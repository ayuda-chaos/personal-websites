import { matchReflection } from "@/lib/companionReflections";
import { COMPANION } from "@/lib/content";
import { VOICE, VOICE_FALLBACK, type VoiceEntry } from "@/lib/companionVoice";

/**
 * The companion's understanding, behind one small door. Typed input resolves
 * to a room walk, a scripted answer, or the honest fallback. AT-01's server
 * route receives every non-navigation question first; this resolver supplies
 * the signed local answer whenever free providers are unavailable.
 *
 * Priority: an exact destination label is a command ("projects" walks).
 * Everything else becomes an answer request; the API receives it first and
 * these signed entries remain the zero-provider fallback.
 */

export type Intent =
  | { kind: "nav"; hash: string; label: string }
  | { kind: "say"; entry: VoiceEntry }
  | { kind: "fallback"; entry: typeof VOICE_FALLBACK }
  | { kind: "none" };

function destinationMatch(q: string): { hash: string; label: string; score: number } | null {
  let best: { hash: string; label: string; score: number } | null = null;
  for (const d of COMPANION.destinations) {
    let score = 0;
    for (const h of [d.label, ...d.aliases]) {
      if (h === q) score = Math.max(score, 3);
      else if (h.startsWith(q) || q.startsWith(h)) score = Math.max(score, 2);
      else if (h.includes(q) || q.includes(h)) score = Math.max(score, 1);
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { hash: d.hash, label: d.label, score };
    }
  }
  return best;
}

function voiceMatch(q: string): VoiceEntry | null {
  const words = q.split(/\s+/).filter((w) => w.length > 2);
  let best: { e: VoiceEntry; score: number } | null = null;
  for (const e of VOICE) {
    let score = 0;
    for (const t of e.triggers) {
      if (t === q) score = Math.max(score, 4);
      else if (q.includes(t)) score = Math.max(score, 3);
      else if (t.includes(q) && q.length >= 4) score = Math.max(score, 2);
      else {
        // shared meaningful words ("what is sapien?" → "sapien")
        const hits = words.filter((w) => t.includes(w)).length;
        if (hits > 0) score = Math.max(score, Math.min(hits, 2));
      }
    }
    if (score > 0 && (!best || score > best.score)) best = { e, score };
  }
  return best && best.score >= 2 ? best.e : null;
}

// Booking intent is a COMMAND, like an exact room name — CompanionSlot checks
// it BEFORE resolveIntent so the wizard starts with real availability instead
// of a model guess. Deliberately conservative: no bare "free"/"call"/"talk"/
// "meet" — those collide with voice triggers ("free will", "talk to him").
const BOOK_RE = /\b(book|booking|schedule|appointment|appointments|meeting|availability|calendar|slot)\b/;
const BOOK_PHRASES = [
  "when can we talk",
  "when can we meet",
  "when are you free",
  "when is he free",
  "are you free",
  "book a call",
];

export function matchBookingIntent(raw: string): boolean {
  const q = raw.trim().toLowerCase();
  return BOOK_RE.test(q) || BOOK_PHRASES.some((p) => q.includes(p));
}

export function resolveIntent(raw: string): Intent {
  const q = raw.trim().toLowerCase().replace(/[?!.]+$/, "");
  if (!q) return { kind: "none" };

  const dest = destinationMatch(q);
  if (dest && dest.score >= 3) return { kind: "nav", hash: dest.hash, label: dest.label };

  const reflection = matchReflection(q);
  if (reflection) return { kind: "say", entry: reflection };

  const said = voiceMatch(q);
  if (said) return { kind: "say", entry: said };

  return { kind: "fallback", entry: VOICE_FALLBACK };
}
