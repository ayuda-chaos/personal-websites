export type Tier = "full" | "lite" | "off";

/**
 * full — desktop: postprocessing, DPR up to 1.5, full particle budget.
 * lite — coarse pointer / small screen / few cores: no post, DPR 1, ~1/4 particles.
 * off  — reduced motion or no WebGL: no canvas at all; the site is pure HTML.
 */
export function computeTier(): Tier {
  if (typeof window === "undefined") return "off";
  // Preview can override quality and motion preferences, never GPU support.
  const forceFull = new URLSearchParams(window.location.search).has("full");
  if (!forceFull && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "off";
  try {
    const probe = document.createElement("canvas");
    // Three r163+ requires WebGL 2. Release the probe immediately: mobile
    // browsers have a small context budget, shared with the companion canvas.
    const context = probe.getContext("webgl2");
    if (!context) return "off";
    context.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    return "off";
  }
  if (forceFull) return "full";
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const small = window.innerWidth < 768;
  const cores = navigator.hardwareConcurrency ?? 8;
  return coarse || small || cores <= 4 ? "lite" : "full";
}
