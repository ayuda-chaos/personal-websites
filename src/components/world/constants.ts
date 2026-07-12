/** World camera — GateClouds/HeroClouds NDC math depends on these. Mirrored as
 * literals in WorldCanvas's <Canvas camera> — keep the two in sync. */
export const CAMERA_Z = 11;
export const CAMERA_FOV = 46;

export const COLOR_BG = "#191714";
export const COLOR_INK = "#F3EDE1";
export const COLOR_ACCENT = "#C77857";

/** Seeded PRNG — pure under React's render rules, deterministic per seed. */
export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
