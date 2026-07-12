export type Tier = "full" | "lite" | "off";

/**
 * full — desktop: postprocessing, DPR up to 1.5, full particle budget.
 * lite — coarse pointer / small screen / few cores: no post, DPR 1, ~1/4 particles.
 * off  — reduced motion or no WebGL: no canvas at all; the site is pure HTML.
 */
export function computeTier(): Tier {
  if (typeof window === "undefined") return "off";
  // local preview escape hatch: ?full overrides every gate (incl. reduced
  // motion) so the owner can always SEE the whole world on demand
  if (new URLSearchParams(window.location.search).has("full")) return "full";
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "off";
  try {
    const probe = document.createElement("canvas");
    if (!probe.getContext("webgl2") && !probe.getContext("webgl")) return "off";
  } catch {
    return "off";
  }
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const small = window.innerWidth < 768;
  const cores = navigator.hardwareConcurrency ?? 8;
  return coarse || small || cores <= 4 ? "lite" : "full";
}
