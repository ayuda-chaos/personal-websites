"use client";

import { useEffect, useRef, useState } from "react";
import {
  generateDays,
  slotsForKind,
  bookableDates,
  monthMatrix,
  monthBounds,
  chicagoToday,
  type DeskDay,
  type Slot,
} from "@/lib/booking";
import { BOOKING, MEETING_TYPES, PLATFORMS, NAME } from "@/lib/content";
import { consumeDeskOpen } from "@/lib/deskBridge";
import type { MeetingKind } from "@/types";

// The appointment desk: a full booking calendar over an email-first backend.
// All schedule math is the pure lib (client renders, the route re-validates).
// ponytail: "held" is client-local only — nothing reserves server-side; the
// owner untangles a rare collision by email.

const WEEK = ["su", "mo", "tu", "we", "th", "fr", "sa"];

// Visitor-locale formatters (undefined locale/tz = theirs). Module-cached.
const localSlot = new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
const localFull = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const localTime = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const ctTime = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit" });
// Chicago calendar dates render through UTC so the label never shifts.
const utcDay = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "short", day: "numeric" });
const utcMonth = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" });

function dateToUtcMs(date: string): number {
  return Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function icsFor(start: number, end: number, kindName: string): string {
  const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//aayushs-home//appointment-desk//EN",
    "BEGIN:VEVENT",
    `UID:${start}@aayushs-home`,
    `DTSTAMP:${stamp(start)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${kindName} with ${NAME}`,
    "DESCRIPTION:The meeting link arrives by email.",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

type Phase = "pick" | "form" | "submitting" | "confirmed" | "offline";

export default function BookingDesk() {
  // v24 the Closed Book: one professional act, then everything.
  const [folded, setFolded] = useState(true);
  const [kind, setKind] = useState<MeetingKind>("intro");
  const [platform, setPlatform] = useState(PLATFORMS[0]?.id ?? "meet");
  const [days, setDays] = useState<DeskDay[] | null>(null);
  const [today, setToday] = useState("");
  const [vtz, setVtz] = useState("");
  const [cursor, setCursor] = useState<{ y: number; m: number } | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [held, setHeld] = useState<Slot | null>(null);
  const [phase, setPhase] = useState<Phase>("pick");
  const [notice, setNotice] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [emailErr, setEmailErr] = useState("");
  const [submitErr, setSubmitErr] = useState("");
  const [icsUrl, setIcsUrl] = useState("");
  const gridRef = useRef<HTMLDivElement>(null);
  const hpRef = useRef<HTMLInputElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);

  // The schedule computes client-side only (hydration law: no clock reads in
  // render or initializers; queueMicrotask per the repo's lint precedent).
  useEffect(() => {
    let alive = true;
    const load = () => {
      queueMicrotask(() => {
        if (!alive) return;
        const now = Date.now();
        const next = generateDays(now);
        setDays(next);
        setToday(chicagoToday(now));
        setVtz(Intl.DateTimeFormat().resolvedOptions().timeZone);
        setCursor((cur) => {
          if (cur) return cur;
          const first = next[0]?.date;
          return first ? { y: Number(first.slice(0, 4)), m: Number(first.slice(5, 7)) } : cur;
        });
      });
    };
    load();
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // AT-01's deep-open path: a pending request unfolds a freshly mounted desk;
  // the event unfolds a desk already on stage.
  useEffect(() => {
    if (consumeDeskOpen()) setFolded(false);
    const onOpen = () => {
      consumeDeskOpen();
      setFolded(false);
    };
    window.addEventListener("desk-open", onOpen);
    return () => window.removeEventListener("desk-open", onOpen);
  }, []);

  // The .ics is a client-built Blob; the URL lives exactly as long as the
  // confirmed panel does.
  useEffect(() => {
    if (phase !== "confirmed" || !held) return;
    const kindName = MEETING_TYPES.find((t) => t.id === kind)?.name ?? kind;
    const url = URL.createObjectURL(
      new Blob([icsFor(held.start, held.end, kindName)], { type: "text/calendar" }),
    );
    setIcsUrl(url);
    return () => {
      URL.revokeObjectURL(url);
      setIcsUrl("");
    };
  }, [phase, held, kind]);

  const bookable = days ? bookableDates(days, kind) : new Set<string>();
  const bounds = days ? monthBounds(days) : null;
  const weeks = cursor ? monthMatrix(cursor.y, cursor.m, bookable) : [];
  const selectedDay = days?.find((d) => d.date === selectedDate) ?? null;
  const daySlots = selectedDay ? slotsForKind(selectedDay, kind) : [];
  const kindType = MEETING_TYPES.find((t) => t.id === kind) ?? MEETING_TYPES[0];

  const pickKind = (next: MeetingKind) => {
    setKind(next);
    setHeld(null);
    if (phase === "form") setPhase("pick");
    if (selectedDate && days && !bookableDates(days, next).has(selectedDate)) setSelectedDate(null);
  };

  const moveMonth = (delta: 1 | -1) => {
    if (!cursor || !bounds) return;
    const y = cursor.y + (cursor.m + delta < 1 ? -1 : cursor.m + delta > 12 ? 1 : 0);
    const m = ((cursor.m + delta + 11) % 12) + 1;
    const before = y < bounds.min.y || (y === bounds.min.y && m < bounds.min.m);
    const after = y > bounds.max.y || (y === bounds.max.y && m > bounds.max.m);
    if (!before && !after) setCursor({ y, m });
  };

  const atMin = cursor && bounds ? cursor.y === bounds.min.y && cursor.m === bounds.min.m : true;
  const atMax = cursor && bounds ? cursor.y === bounds.max.y && cursor.m === bounds.max.m : true;

  // Roving arrows across the month grid; buttons handle Enter/Space natively.
  const onGridKey = (e: React.KeyboardEvent) => {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const step = steps[e.key];
    const from = (e.target as HTMLElement).getAttribute("data-date");
    if (!step || !from) return;
    e.preventDefault();
    const cd = new Date(dateToUtcMs(from) + step * 86_400_000);
    const target = `${cd.getUTCFullYear()}-${String(cd.getUTCMonth() + 1).padStart(2, "0")}-${String(cd.getUTCDate()).padStart(2, "0")}`;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${target}"]`)?.focus();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!held) return;
    const okEmail = EMAIL_RE.test(email.trim());
    setEmailErr(okEmail ? "" : "a real address, so my reply can find you");
    if (!name.trim() || !okEmail) return;
    setPhase("submitting");
    setSubmitErr("");
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 16_000);
    try {
      const res = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          platform,
          start: new Date(held.start).toISOString(),
          name: name.trim(),
          email: email.trim(),
          note: note.trim(),
          tz: vtz,
          website: hpRef.current?.value ?? "",
        }),
        signal: ctrl.signal,
      });
      if (res.ok) {
        setPhase("confirmed");
        return;
      }
      const data = (await res.json().catch(() => null)) as { reason?: string } | null;
      if (data?.reason === "invalid-slot") {
        setDays(generateDays(Date.now()));
        setHeld(null);
        setNotice(BOOKING.expired);
        setPhase("pick");
      } else if (res.status === 429 || res.status === 503) {
        setPhase("offline");
      } else {
        setSubmitErr(BOOKING.failed);
        setPhase("form");
      }
    } catch {
      setSubmitErr(BOOKING.failed);
      setPhase("form");
    } finally {
      window.clearTimeout(timer);
    }
  };

  const reset = () => {
    setHeld(null);
    setSelectedDate(null);
    setNotice("");
    setSubmitErr("");
    setPhase("pick");
  };

  const unfold = () => {
    setFolded(false);
    // activation moves focus into the revealed act
    requestAnimationFrame(() => {
      plateRef.current?.querySelector<HTMLButtonElement>(".desk-kind-chip")?.focus();
    });
  };

  const nextOpen = days?.[0]?.slots[0]?.start ?? null;
  const weekendCount = days ? new Set(days.map((d) => d.weekend)).size : 0;

  const final = phase === "confirmed" || phase === "offline";

  // One tabbable day per month view: the selection if visible, else the first
  // open day — so Tab always lands somewhere real and arrows take over.
  const cells = weeks.flat();
  const rovingDate =
    selectedDate && cells.some((c) => c.inMonth && c.date === selectedDate)
      ? selectedDate
      : cells.find((c) => c.bookable)?.date ?? null;

  return (
    <div className="desk-plate" ref={plateRef}>
      <div className="desk-head">
        <span>{BOOKING.eyebrow}</span>
        <span>{BOOKING.hours}</span>
      </div>

      {phase === "confirmed" && (
        <div className="desk-final" aria-live="polite">
          <p className="desk-final-title">{BOOKING.confirmedTitle}</p>
          <p className="desk-final-body">{BOOKING.confirmedBody.replace("{email}", email.trim())}</p>
          {held && (
            <p className="desk-final-meta">
              {kindType.name} · {localFull.format(held.start)} to {localTime.format(held.end)}
              <br />
              {ctTime.format(held.start)} to {ctTime.format(held.end)} {BOOKING.ctNote}
            </p>
          )}
          <div className="desk-final-actions">
            {icsUrl && (
              <a className="desk-chip" href={icsUrl} download="appointment.ics">
                {BOOKING.ics}
              </a>
            )}
            <button type="button" className="desk-chip" onClick={reset}>
              {BOOKING.again}
            </button>
          </div>
        </div>
      )}

      {phase === "offline" && (
        <div className="desk-final" aria-live="polite">
          <p className="desk-final-title">{BOOKING.offlineTitle}</p>
          <p className="desk-final-body">
            {BOOKING.offlineBody}
            {BOOKING.offlineEmail && (
              <>
                {" "}
                <a className="underline" href={`mailto:${BOOKING.offlineEmail}`}>
                  {BOOKING.offlineEmail}
                </a>
              </>
            )}
          </p>
          <div className="desk-final-actions">
            <button type="button" className="desk-chip" onClick={reset}>
              {BOOKING.again}
            </button>
          </div>
        </div>
      )}

      {!final && folded && (
        <div className="desk-fold">
          <p className="desk-fold-lead">{BOOKING.foldedLead}</p>
          <button type="button" className="desk-act" aria-expanded={false} onClick={unfold}>
            {BOOKING.foldedCta}
          </button>
          {nextOpen !== null && (
            <p className="desk-fold-live">
              {BOOKING.nextOpenLabel} <strong>{localFull.format(nextOpen)}</strong> · {weekendCount}{" "}
              {BOOKING.weekendsOpenLabel}
            </p>
          )}
        </div>
      )}

      {!final && !folded && (
        <div className="desk-unfold">
          <p className="desk-lead">{BOOKING.lead}</p>
          <div className="desk-body">
            <div className="desk-rail">
              <p className="desk-rail-name">{NAME}</p>
              <div>
                <span className="desk-sec-label" id="desk-kind-label">
                  {BOOKING.kindLabel}
                </span>
                <div role="group" aria-labelledby="desk-kind-label">
                  {MEETING_TYPES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`desk-chip desk-kind-chip${kind === t.id ? " is-on" : ""}`}
                      aria-pressed={kind === t.id}
                      onClick={() => pickKind(t.id)}
                    >
                      <span className="desk-kind-name">
                        {t.name}
                        <span className="desk-kind-min">{t.minutes} min</span>
                      </span>
                      <span className="desk-kind-line">{t.line}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="desk-sec-label" id="desk-platform-label">
                  {BOOKING.platformLabel}
                </span>
                <div className="desk-platform-row" role="group" aria-labelledby="desk-platform-label">
                  {PLATFORMS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`desk-chip${platform === p.id ? " is-on" : ""}`}
                      aria-pressed={platform === p.id}
                      onClick={() => setPlatform(p.id)}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
              <p className="desk-tz">
                {BOOKING.tzNote}
                {vtz ? ` (${vtz})` : ""}
                <br />
                {BOOKING.ctNote}
              </p>
            </div>

            <div className="desk-cal">
              <div className="desk-cal-head">
                <span className="desk-cal-title" aria-live="polite">
                  {cursor ? utcMonth.format(Date.UTC(cursor.y, cursor.m - 1, 1)) : ""}
                </span>
                <div className="desk-cal-nav">
                  <button
                    type="button"
                    className="desk-chip"
                    aria-label="Previous month"
                    aria-disabled={atMin}
                    tabIndex={atMin ? -1 : 0}
                    onClick={() => moveMonth(-1)}
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    className="desk-chip"
                    aria-label="Next month"
                    aria-disabled={atMax}
                    tabIndex={atMax ? -1 : 0}
                    onClick={() => moveMonth(1)}
                  >
                    ›
                  </button>
                </div>
              </div>
              <div className="desk-cal-week" aria-hidden>
                {WEEK.map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </div>
              <div className="desk-cal-grid" ref={gridRef} onKeyDown={onGridKey}>
                {weeks.flat().map((cell) => {
                  const open = cell.bookable;
                  const selected = cell.date === selectedDate;
                  const cls = [
                    "desk-cal-day",
                    cell.inMonth ? "" : "is-out",
                    open ? "is-open" : "",
                    selected ? "is-selected" : "",
                    cell.date === today ? "is-today" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <button
                      key={cell.date}
                      type="button"
                      className={cls}
                      data-date={cell.inMonth ? cell.date : undefined}
                      aria-disabled={!open}
                      aria-pressed={selected}
                      aria-label={`${utcDay.format(dateToUtcMs(cell.date))}${open ? ", available" : ""}`}
                      tabIndex={open && cell.date === rovingDate ? 0 : -1}
                      onClick={() => {
                        if (!open) return;
                        setSelectedDate(cell.date);
                        setHeld(null);
                        setNotice("");
                        if (phase === "form") setPhase("pick");
                      }}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
              {notice && (
                <p className="desk-notice" role="alert">
                  {notice}
                </p>
              )}
            </div>

            <div className="desk-side">
              {(phase === "pick" || !held) && (
                <>
                  <p className="desk-side-head">
                    {selectedDay ? utcDay.format(dateToUtcMs(selectedDay.date)) : BOOKING.slotsLabel}
                  </p>
                  {selectedDay ? (
                    <div className="desk-slots" data-lenis-prevent>
                      {daySlots.map((slot) => (
                        <button
                          key={slot.start}
                          type="button"
                          className="desk-chip desk-slot"
                          onClick={() => {
                            setHeld(slot);
                            setPhase("form");
                          }}
                        >
                          <span>{localSlot.format(slot.start)}</span>
                          <span className="desk-slot-ct">{ctTime.format(slot.start)} CT</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="desk-slots-empty">{BOOKING.slotsEmpty}</p>
                  )}
                </>
              )}

              {held && (phase === "form" || phase === "submitting") && (
                <form className="desk-form" onSubmit={submit}>
                  <p className="desk-summary">
                    <strong>{kindType.name}</strong> · {PLATFORMS.find((p) => p.id === platform)?.name}
                    <br />
                    {localFull.format(held.start)} to {localTime.format(held.end)}
                    <br />
                    {ctTime.format(held.start)} to {ctTime.format(held.end)} CT
                  </p>
                  <button type="button" className="desk-back" onClick={() => setPhase("pick")}>
                    ← {BOOKING.back}
                  </button>
                  <div className="desk-field">
                    <label htmlFor="desk-name">{BOOKING.nameLabel}</label>
                    <input
                      id="desk-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={120}
                      required
                      autoComplete="name"
                    />
                  </div>
                  <div className="desk-field">
                    <label htmlFor="desk-email">{BOOKING.emailLabel}</label>
                    <input
                      id="desk-email"
                      type="email"
                      inputMode="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => setEmailErr(email && !EMAIL_RE.test(email.trim()) ? "a real address, so my reply can find you" : "")}
                      maxLength={254}
                      required
                      autoComplete="email"
                    />
                    {emailErr && (
                      <p className="desk-error" role="alert">
                        {emailErr}
                      </p>
                    )}
                  </div>
                  <div className="desk-field">
                    <label htmlFor="desk-note">{BOOKING.noteLabel}</label>
                    <textarea id="desk-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
                  </div>
                  <input ref={hpRef} className="desk-hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden />
                  <button type="submit" className="desk-submit" disabled={phase === "submitting"}>
                    {phase === "submitting" ? BOOKING.sending : BOOKING.submit}
                  </button>
                  {submitErr && (
                    <p className="desk-error" role="alert">
                      {submitErr}
                    </p>
                  )}
                  <p className="desk-privacy">{BOOKING.privacy}</p>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
