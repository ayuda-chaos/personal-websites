/**
 * The field bridge (v13). AT-01's two experiences reach the background field,
 * and the field's phase reaches back into the house. Module-scope mutables
 * written ONLY through the exported mutators — the homeBridge / sunScrub mold;
 * the react-hooks compiler forbids component code from writing module state.
 *
 * The owner's distinction, built literally: "what you think is one experience
 * and when you say it, that is different. When you do it in your reasoning
 * that is one thing, but when you give the output that is another thing."
 * While he reasons the medium widens (possibility opens); the instant an
 * answer lands it collapses to one held band.
 *
 * THE RULE: this carries STATE, never words. Nothing here may influence what
 * AT-01 says — only how the medium behaves while he thinks and while he
 * answers.
 */

export const FIELD_MIND = {
  think: 0 as 0 | 1,
  thinkAt: 0, // performance.now() of the last write — staleness guard
  spokeAt: 0, // performance.now() the answer landed
};

export function setFieldThinking(on: boolean) {
  FIELD_MIND.think = on ? 1 : 0;
  FIELD_MIND.thinkAt = typeof performance === "undefined" ? 0 : performance.now();
}

export function markFieldSpoke() {
  const now = typeof performance === "undefined" ? 0 : performance.now();
  FIELD_MIND.think = 0;
  FIELD_MIND.thinkAt = now;
  FIELD_MIND.spokeAt = now;
}

/**
 * FieldScene writes the medium's phase each frame (−1..1); HomeScene reads it
 * so the seven panes breathe ±4% with the field — the medium passing through
 * the house. Stale (>250ms) reads as 0, the sunScrub rule: a suspended or
 * off-stage field can never pin the house's lights.
 */
export const FIELD_PULSE = { phase: 0, wrote: 0 };

export function writeFieldPulse(v: number) {
  FIELD_PULSE.phase = v;
  FIELD_PULSE.wrote = typeof performance === "undefined" ? 0 : performance.now();
}

export function fieldPulse(): number {
  if (typeof performance === "undefined") return 0;
  return performance.now() - FIELD_PULSE.wrote > 250 ? 0 : FIELD_PULSE.phase;
}

// dev aid (the __sunScrub / __homeAnchors precedent): headless verification
// must be able to drive the field without a live /api/companion key
if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
  (window as unknown as Record<string, unknown>).__fieldMind = {
    state: FIELD_MIND,
    pulse: FIELD_PULSE,
    think: setFieldThinking,
    spoke: markFieldSpoke,
  };
}
