/**
 * The appointment desk's pure math: Fri/Sat 11:00–20:00 America/Chicago,
 * 30-minute slots, ~4-weekend horizon, 12h lead time. Shared by the client
 * (renders the calendar) and POST /api/booking (re-validates a submitted slot).
 *
 * Laws of this file:
 * - Pure: every function takes nowMs — no Date.now(), no module-scope clock.
 *   (scripts/check-booking.mjs asserts the DST boundaries; run it on change.)
 * - Erasable TypeScript only, and `import type` only — Node 24's type
 *   stripping runs this file directly from that .mjs check script, so any
 *   runtime import (the @/ alias never resolves outside Next) would crash it.
 * - No date library (repo law) — Intl.DateTimeFormat, module-cached, is the
 *   only timezone oracle.
 */
import type { MeetingKind } from "../types";

export interface Slot {
  start: number; // UTC ms
  end: number;
}

export interface DeskDay {
  /** Chicago calendar date, "YYYY-MM-DD" — the desk's identity for the day. */
  date: string;
  /** 0-based ordinal of the weekend (Fri+Sat pair) this day belongs to. */
  weekend: number;
  slots: Slot[];
}

export interface CalCell {
  date: string;
  day: number;
  inMonth: boolean;
  bookable: boolean;
}

export const TZ = "America/Chicago";
export const SLOT_MS = 30 * 60_000;
export const KIND_MINUTES: Record<MeetingKind, number> = { intro: 30, working: 60 };
const DAY_START_MIN = 11 * 60; // 11:00
const DAY_END_MIN = 20 * 60; // 20:00, exclusive — last 30-min start is 19:30
const LEAD_MS = 12 * 3_600_000;
const WEEKENDS = 4;
const SCAN_DAYS = 35;
const DAY_MS = 86_400_000;

const offsetFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  timeZoneName: "longOffset",
});

/** Chicago's UTC offset (ms) at a given instant — "GMT-05:00"/"GMT-06:00". */
function tzOffsetMs(atUtcMs: number): number {
  const name =
    offsetFmt.formatToParts(new Date(atUtcMs)).find((p) => p.type === "timeZoneName")?.value ?? "";
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  if (!m) return -6 * 3_600_000; // CST — unreachable while Intl knows Chicago
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 3_600_000 + Number(m[3]) * 60_000);
}

/**
 * Chicago wall clock → UTC instant, two-pass fixed point. US transitions land
 * at 02:00 local, far from the 11:00–20:00 window, so the second pass settles
 * every date this desk can produce.
 */
function wallToUtc(y: number, m: number, d: number, minutes: number): number {
  const naive = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  const guess = naive - tzOffsetMs(naive);
  return naive - tzOffsetMs(guess);
}

const dateFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today as a Chicago calendar date. */
function chicagoYmd(nowMs: number): { y: number; m: number; d: number } {
  const parts = dateFmt.formatToParts(new Date(nowMs));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { y: get("year"), m: get("month"), d: get("day") };
}

function ymdKey(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function chicagoToday(nowMs: number): string {
  const { y, m, d } = chicagoYmd(nowMs);
  return ymdKey(y, m, d);
}

/**
 * All bookable desk days from now: Fridays and Saturdays inside the horizon,
 * each with its surviving 30-minute slots. Enumeration walks calendar dates
 * (Date.UTC normalizes overflow) — never 24h-stepping an instant, which can
 * skip or repeat a Chicago date across a DST transition.
 */
export function generateDays(nowMs: number): DeskDay[] {
  const { y, m, d } = chicagoYmd(nowMs);
  const days: DeskDay[] = [];
  const weekendKeys: string[] = [];

  for (let i = 0; i <= SCAN_DAYS; i++) {
    const dayMs = Date.UTC(y, m - 1, d + i);
    const wd = new Date(dayMs).getUTCDay(); // weekday of the pure calendar date
    if (wd !== 5 && wd !== 6) continue;

    const cd = new Date(dayMs);
    const cy = cd.getUTCFullYear();
    const cm = cd.getUTCMonth() + 1;
    const cdd = cd.getUTCDate();

    const slots: Slot[] = [];
    for (let min = DAY_START_MIN; min < DAY_END_MIN; min += 30) {
      const start = wallToUtc(cy, cm, cdd, min);
      if (start < nowMs + LEAD_MS) continue;
      slots.push({ start, end: start + SLOT_MS });
    }
    if (slots.length === 0) continue;

    // The weekend is keyed by its Friday's calendar date.
    const fridayKey = String(dayMs - (wd === 6 ? DAY_MS : 0));
    let weekend = weekendKeys.indexOf(fridayKey);
    if (weekend === -1) {
      if (weekendKeys.length >= WEEKENDS) continue;
      weekendKeys.push(fridayKey);
      weekend = weekendKeys.length - 1;
    }
    days.push({ date: ymdKey(cy, cm, cdd), weekend, slots });
  }
  return days;
}

/**
 * The starts offered for a kind. Intro: every slot. Working (60 min): only
 * starts whose following half hour is also free on the same day — so the last
 * working start is 19:00.
 */
export function slotsForKind(day: DeskDay, kind: MeetingKind): Slot[] {
  if (kind === "intro") return day.slots;
  const starts = new Set(day.slots.map((s) => s.start));
  return day.slots
    .filter((s) => starts.has(s.start + SLOT_MS))
    .map((s) => ({ start: s.start, end: s.start + 2 * SLOT_MS }));
}

/** Server-side truth for POST /api/booking: is this exact start bookable now? */
export function isBookableStart(nowMs: number, startMs: number, kind: MeetingKind): boolean {
  if (!Number.isFinite(startMs)) return false;
  for (const day of generateDays(nowMs)) {
    if (slotsForKind(day, kind).some((s) => s.start === startMs)) return true;
  }
  return false;
}

/** Dates with at least one start for the kind (a 19:30-only day is intro-only). */
export function bookableDates(days: DeskDay[], kind: MeetingKind): Set<string> {
  const set = new Set<string>();
  for (const day of days) {
    if (slotsForKind(day, kind).length > 0) set.add(day.date);
  }
  return set;
}

/**
 * Pure calendar layout for one month: Sun-first weeks of 7, padded with
 * adjacent-month cells. No timezone logic — cells are calendar dates.
 */
export function monthMatrix(year: number, month: number, bookable: Set<string>): CalCell[][] {
  const firstMs = Date.UTC(year, month - 1, 1);
  const lead = new Date(firstMs).getUTCDay();
  const weeks: CalCell[][] = [];
  let cursor = -lead; // day offset from the 1st; negatives land in the prior month

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  while (cursor < daysInMonth) {
    const week: CalCell[] = [];
    for (let i = 0; i < 7; i++, cursor++) {
      const cd = new Date(Date.UTC(year, month - 1, 1 + cursor));
      const date = ymdKey(cd.getUTCFullYear(), cd.getUTCMonth() + 1, cd.getUTCDate());
      const inMonth = cd.getUTCMonth() === month - 1;
      week.push({ date, day: cd.getUTCDate(), inMonth, bookable: inMonth && bookable.has(date) });
    }
    weeks.push(week);
  }
  return weeks;
}

/** First/last month the horizon touches — clamps the calendar's arrows. */
export function monthBounds(days: DeskDay[]): { min: { y: number; m: number }; max: { y: number; m: number } } {
  const parse = (date: string) => ({ y: Number(date.slice(0, 4)), m: Number(date.slice(5, 7)) });
  if (days.length === 0) {
    const only = { y: 0, m: 0 };
    return { min: only, max: only };
  }
  return { min: parse(days[0].date), max: parse(days[days.length - 1].date) };
}
