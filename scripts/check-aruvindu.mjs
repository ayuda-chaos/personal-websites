// AruVindu's one runnable check: node scripts/check-aruvindu.mjs
// Asserts the owner's text parses into the shape the page and the Work lead
// rely on (Node 24 strips the types on import). If he edits the text and this
// fails, the parser — not his words — is what needs to change.
import assert from "node:assert/strict";
import { ARUVINDU, ARUVINDU_LEAD, ARUVINDU_MD, inlineSegments, plain } from "../src/lib/aruvindu.ts";

const d = ARUVINDU;
assert.equal(d.title, "ARUVINDU");
assert.equal(d.tagline, "Where Existence Encounters Itself.");
assert.deepEqual(d.close, { name: "AruVindu.", tagline: "Where Existence Encounters Itself." });

assert.equal(d.parts.length, 13, "intro + I–XII");
assert.equal(d.parts[0].title, "The Beginning of Our Inquiry");
assert.equal(d.parts[0].numeral, null);
assert.deepEqual(
  d.parts.slice(1).map((p) => p.numeral),
  ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"],
);
assert.equal(d.parts[5].title, "Our Approach to Inquiry — Aperality");

const ids = [...d.parts.map((p) => p.id), ...d.parts.flatMap((p) => p.blocks.filter((b) => b.type === "sub").map((b) => b.id))];
assert.equal(new Set(ids).size, ids.length, "every anchor id is unique");
assert.ok(ids.every((id) => /^[a-z0-9-]+$/.test(id)), "ids are url-safe");

// every mark pairs up: no stray * survives rendering
for (const p of d.parts)
  for (const b of p.blocks)
    for (const s of inlineSegments(b.text)) assert.ok(!s.text.includes("*"), `stray * in: ${b.text.slice(0, 60)}`);

// nothing is lost: every word of the paste reaches the parsed document
const all = [d.title, d.tagline, ...d.parts.flatMap((p) => [p.title, ...p.blocks.map((b) => b.text)]), d.close.name, d.close.tagline]
  .map(plain)
  .join(" ");
const norm = (s) =>
  s
    .replace(/^##\s+[IVXLC]+\.\s+/gm, "")
    .replace(/^#+\s+/gm, "")
    .replace(/^---$/gm, "")
    .replace(/\*+/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .join(" ");
assert.equal(norm(all), norm(ARUVINDU_MD), "parsed text matches the paste word for word");

assert.ok(ARUVINDU_LEAD.lede?.startsWith("AruVindu is an evolving undertaking"), "lede found");
assert.ok(ARUVINDU_LEAD.mission?.startsWith("To create the conditions"), "mission found");
assert.ok(d.minutes >= 20 && d.minutes <= 30, `reading time ${d.minutes}`);

console.log(`aruvindu ok — ${d.parts.length} parts, ${d.words} words, ~${d.minutes} min`);
