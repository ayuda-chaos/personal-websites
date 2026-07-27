import { NextResponse } from "next/server";
import { isBookableStart, KIND_MINUTES } from "@/lib/booking";
import { MEETING_TYPES, PLATFORMS } from "@/lib/content";
import type { MeetingKind } from "@/types";

// The appointment desk, email-first: a valid request becomes ONE email to the
// owner's inbox (reply-to = the visitor) and nothing else. The email IS the
// store — if the send fails, the booking fails; we never falsely confirm.
// ponytail: no availability ledger — two visitors can request the same slot at
// personal-site odds and the owner resolves it by email. Upgrade path: a
// Notion "Bookings" DB + GET /api/booking/slots subtraction, client unchanged.
export const runtime = "nodejs";
export const maxDuration = 15;

// Basic per-instance protection for a public form — the companion route's
// limiter with tighter constants (a booking is rarer than a chat turn).
const WINDOW_MS = 60 * 60 * 1000;
const MAX_REQUESTS = 5;
const visitors = new Map<string, { count: number; resetAt: number }>();

function allowed(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const entry = visitors.get(ip);
  if (!entry || entry.resetAt <= now) {
    visitors.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_REQUESTS) return false;
  entry.count += 1;
  if (visitors.size > 500) {
    for (const [key, value] of visitors) if (value.resetAt <= now) visitors.delete(key);
  }
  return true;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PLATFORM_IDS = new Set(PLATFORMS.map((p) => p.id));

const dallasFull = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago",
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const dallasTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});
const dallasSubject = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago",
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

/** "Fri, Jul 31, 2026, 11:00 AM – 11:30 AM CDT" — tz name honest (CDT/CST). */
function dallasRange(startMs: number, endMs: number): string {
  return `${dallasFull.format(startMs)} – ${dallasTime.format(endMs)}`;
}

/** The visitor's own wall-clock line; a garbage tz must never 500 the route. */
function visitorRange(startMs: number, endMs: number, tz: string): string | null {
  try {
    const full = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
    const time = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" });
    return `${full.format(startMs)} – ${time.format(endMs)} (${tz})`;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  if (!allowed(req)) {
    return NextResponse.json(
      { off: true, reason: "rate-limit", message: "The desk needs a short pause — try again in a while." },
      { status: 429 },
    );
  }

  let kind: MeetingKind | null = null;
  let startMs = NaN;
  let name = "";
  let email = "";
  let note = "";
  let tz = "";
  let platform = "";
  let honey = "";
  try {
    const body = (await req.json()) as Record<string, unknown>;
    kind = body.kind === "intro" || body.kind === "working" ? body.kind : null;
    startMs = typeof body.start === "string" ? Date.parse(body.start) : NaN;
    name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
    email = typeof body.email === "string" ? body.email.trim().slice(0, 254) : "";
    note = typeof body.note === "string" ? body.note.trim().slice(0, 1000) : "";
    tz = typeof body.tz === "string" ? body.tz.trim().slice(0, 64) : "";
    platform = typeof body.platform === "string" ? body.platform.trim().slice(0, 40) : "";
    honey = typeof body.website === "string" ? body.website : "";
  } catch {
    return NextResponse.json({ off: true, reason: "invalid-request" }, { status: 400 });
  }

  // Bots fill the invisible field; they get a quiet yes and no email.
  if (honey) return NextResponse.json({ ok: true });

  if (!kind || !name || !EMAIL_RE.test(email) || !PLATFORM_IDS.has(platform)) {
    return NextResponse.json({ off: true, reason: "invalid-request" }, { status: 400 });
  }
  if (!Number.isFinite(startMs) || !isBookableStart(Date.now(), startMs, kind)) {
    return NextResponse.json({ off: true, reason: "invalid-slot" }, { status: 400 });
  }

  const key = process.env.RESEND_API_KEY;
  const to = process.env.BOOKING_TO_EMAIL;
  if (!key || !to) {
    console.error("[booking] missing env", { hasKey: !!key, hasTo: !!to });
    return NextResponse.json({ off: true, reason: "no-provider" }, { status: 503 });
  }

  const endMs = startMs + KIND_MINUTES[kind] * 60_000;
  const kindName = MEETING_TYPES.find((t) => t.id === kind)?.name ?? kind;
  const platformName = PLATFORMS.find((p) => p.id === platform)?.name ?? platform;
  const visitorLine = tz ? visitorRange(startMs, endMs, tz) : null;

  const text = [
    "New appointment request",
    "",
    `Kind      ${kindName} (${KIND_MINUTES[kind]} min)`,
    `Platform  ${platformName}`,
    `Dallas    ${dallasRange(startMs, endMs)}`,
    ...(visitorLine ? [`Visitor   ${visitorLine}`] : []),
    "",
    `Name      ${name}`,
    `Email     ${email}`,
    ...(note ? [`Note      ${note}`] : []),
    "",
    "Reply to this email to send the meeting link.",
  ].join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.BOOKING_FROM_EMAIL || "Appointment Desk <onboarding@resend.dev>",
        to: [to],
        reply_to: email, // snake_case — raw Resend REST, not the SDK's replyTo
        subject: `Booking request — ${kindName} · ${dallasSubject.format(startMs)}`,
        text,
      }),
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("[booking] resend error", res.status, body);
      return NextResponse.json({ off: true, reason: "send-failed" }, { status: 503 });
    }
  } catch {
    return NextResponse.json({ off: true, reason: "send-failed" }, { status: 503 });
  }

  // Instant confirmation to the visitor — fire-and-forget so a failure here
  // never blocks the booking (the owner already has the request).
  const fromAddr = process.env.BOOKING_FROM_EMAIL || "Appointment Desk <onboarding@resend.dev>";
  const visitorText = [
    `Hi ${name},`,
    "",
    `Thank you for requesting an appointment.`,
    "",
    `${kindName} (${KIND_MINUTES[kind]} min)`,
    `Platform: ${platformName}`,
    ...(visitorLine ? [`Time: ${visitorLine}`] : [`Time: ${dallasRange(startMs, endMs)}`]),
    "",
    `I'll follow up shortly with the meeting link and any details you need.`,
    "",
    "— Aayush",
  ].join("\n");

  fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: fromAddr,
      to: [email],
      subject: `Appointment requested — ${kindName} · ${dallasSubject.format(startMs)}`,
      text: visitorText,
    }),
    signal: AbortSignal.timeout(8_000),
    cache: "no-store",
  }).catch(() => {});

  return NextResponse.json({ ok: true });
}
