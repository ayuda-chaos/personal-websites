import { COMPANION } from "@/lib/content";

/**
 * The companion's understanding, behind one small door. Phase 2: typed input
 * resolves to a room. Phase 3 swaps the inside for scripted answers (and one
 * day a serverless LLM) without changing this signature.
 */

export type Intent =
  | { kind: "nav"; hash: string; label: string }
  | { kind: "none" };

export function resolveIntent(raw: string): Intent {
  const q = raw.trim().toLowerCase();
  if (!q) return { kind: "none" };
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
  return best ? { kind: "nav", hash: best.hash, label: best.label } : { kind: "none" };
}
