import { COMPANION } from "@/lib/content";
import { VOICE, VOICE_FALLBACK, type VoiceEntry } from "@/lib/companionVoice";

/**
 * The companion's understanding, behind one small door. Typed input resolves
 * to a room walk, a scripted answer, or the honest fallback. Phase-3+ note:
 * a serverless LLM can one day stand behind this same signature (an async
 * variant that falls back to these scripts) — do not add one now.
 *
 * Priority: an exact destination label is a command ("projects" walks);
 * otherwise the voice answers; otherwise a partial destination match walks;
 * otherwise the fallback speaks.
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

export function resolveIntent(raw: string): Intent {
  const q = raw.trim().toLowerCase().replace(/[?!.]+$/, "");
  if (!q) return { kind: "none" };

  const dest = destinationMatch(q);
  if (dest && dest.score >= 3) return { kind: "nav", hash: dest.hash, label: dest.label };

  const said = voiceMatch(q);
  if (said) return { kind: "say", entry: said };

  if (dest) return { kind: "nav", hash: dest.hash, label: dest.label };

  return { kind: "fallback", entry: VOICE_FALLBACK };
}
