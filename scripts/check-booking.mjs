// The appointment desk's one runnable check: node scripts/check-booking.mjs
// Asserts the DST-correct slot math in src/lib/booking.ts (Node 24 strips the
// types on import). Every expected instant below was derived by hand from the
// IANA rules: US DST ends Nov 1 2026, begins Mar 14 2027; CDT = UTC-5, CST = UTC-6.
import assert from "node:assert/strict";
import {
  generateDays,
  slotsForKind,
  isBookableStart,
  bookableDates,
  monthMatrix,
  monthBounds,
  chicagoToday,
} from "../src/lib/booking.ts";

// ── 1. CDT correctness ──────────────────────────────────────────────────────
// Sat Jul 25 2026, 19:00 CDT. First bookable day is Fri Jul 31.
let now = Date.parse("2026-07-26T00:00:00Z");
let days = generateDays(now);
assert.equal(chicagoToday(now), "2026-07-25");
assert.equal(days[0].date, "2026-07-31");
assert.equal(days[0].slots.length, 18);
assert.equal(days[0].slots[0].start, Date.parse("2026-07-31T16:00:00Z")); // 11:00 CDT
// 19:30 CDT Friday lands on the NEXT UTC day — the case naive date math drops.
assert.equal(days[0].slots[17].start, Date.parse("2026-08-01T00:30:00Z"));
assert.equal(days.length, 8); // 4 weekends × Fri+Sat
assert.ok(new Set(days.map((d) => d.weekend)).size <= 4);
assert.ok(days.every((d) => d.slots.every((s) => s.start >= now + 12 * 3_600_000)));

// ── 2. Fall-back weekend (Nov 1 2026, 02:00 local) ─────────────────────────
now = Date.parse("2026-10-26T00:00:00Z"); // Sun Oct 25, 19:00 CDT
days = generateDays(now);
const oct30 = days.find((d) => d.date === "2026-10-30");
const nov6 = days.find((d) => d.date === "2026-11-06");
assert.equal(oct30.slots[0].start, Date.parse("2026-10-30T16:00:00Z")); // 11:00 CDT
assert.equal(nov6.slots[0].start, Date.parse("2026-11-06T17:00:00Z")); // 11:00 CST

// ── 3. Spring-forward weekend (Mar 14 2027) ─────────────────────────────────
now = Date.parse("2027-03-08T00:00:00Z"); // Sun Mar 7, 18:00 CST
days = generateDays(now);
const mar12 = days.find((d) => d.date === "2027-03-12");
const mar19 = days.find((d) => d.date === "2027-03-19");
assert.equal(mar12.slots[0].start, Date.parse("2027-03-12T17:00:00Z")); // 11:00 CST
assert.equal(mar19.slots[0].start, Date.parse("2027-03-19T16:00:00Z")); // 11:00 CDT

// ── 4. Lead cutoff ──────────────────────────────────────────────────────────
// Fri Jul 31, 18:00 CDT: the rest of Friday is inside 12h — Saturday leads.
now = Date.parse("2026-07-31T23:00:00Z");
days = generateDays(now);
assert.equal(days[0].date, "2026-08-01");
assert.equal(days[0].slots.length, 18);
assert.equal(days[0].slots[0].start, Date.parse("2026-08-01T16:00:00Z"));

// ── 5. Working adjacency ────────────────────────────────────────────────────
now = Date.parse("2026-07-26T00:00:00Z");
days = generateDays(now);
const working = slotsForKind(days[0], "working");
assert.equal(working.length, 17); // last start 19:00 — 19:30 has no partner
assert.equal(working[16].start, Date.parse("2026-08-01T00:00:00Z")); // 19:00 CDT
assert.ok(working.every((s) => s.end - s.start === 3_600_000));
assert.equal(slotsForKind(days[0], "intro").length, 18);

// ── 6. isBookableStart ──────────────────────────────────────────────────────
assert.equal(isBookableStart(now, Date.parse("2026-07-31T16:00:00Z"), "intro"), true);
assert.equal(isBookableStart(now, Date.parse("2026-07-31T16:00:00Z"), "working"), true);
assert.equal(isBookableStart(now, Date.parse("2026-08-02T16:00:00Z"), "intro"), false); // Sunday
assert.equal(isBookableStart(now, Date.parse("2026-07-31T16:07:00Z"), "intro"), false); // off-grid
assert.equal(isBookableStart(now, Date.parse("2026-08-01T00:30:00Z"), "working"), false); // 19:30
assert.equal(isBookableStart(now, Date.parse("2026-08-01T00:30:00Z"), "intro"), true);
assert.equal(isBookableStart(now, Date.parse("2026-09-25T16:00:00Z"), "intro"), false); // horizon
assert.equal(isBookableStart(now, NaN, "intro"), false);

// ── 7. bookableDates is kind-aware ──────────────────────────────────────────
const dates = bookableDates(days, "working");
assert.ok(dates.has("2026-07-31"));
assert.equal(dates.size, 8);

// ── 8. monthMatrix ──────────────────────────────────────────────────────────
const weeks = monthMatrix(2026, 7, dates); // July 2026 starts on a Wednesday
assert.equal(weeks.length, 5);
assert.ok(weeks.every((w) => w.length === 7));
assert.equal(weeks[0][0].inMonth, false); // Sun Jun 28 padding
assert.equal(weeks[0][3].date, "2026-07-01");
const jul31 = weeks.flat().find((c) => c.date === "2026-07-31");
assert.equal(jul31.bookable, true);
assert.ok(weeks.flat().every((c) => c.bookable === false || c.inMonth));

const bounds = monthBounds(days);
assert.deepEqual(bounds.min, { y: 2026, m: 7 });
assert.deepEqual(bounds.max, { y: 2026, m: 8 });

console.log("booking math ok");
