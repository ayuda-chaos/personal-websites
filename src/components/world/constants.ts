/** World camera — GateClouds/SkyScene NDC math depends on these. Mirrored as
 * literals in WorldCanvas's <Canvas camera> — keep the two in sync. */
export const CAMERA_Z = 11;
export const CAMERA_FOV = 46;

export const COLOR_BG = "#191714";
export const COLOR_INK = "#F3EDE1";
export const COLOR_ACCENT = "#C77857";

/** Local wall-clock minutes since midnight in a timezone (cached Intl).
 *  Frame-loop friendly: call sparingly (~1/s), never during render/SSR. */
const minuteFormatters = new Map<string, Intl.DateTimeFormat>();
export function localMinutes(timeZone: string): number {
  let f = minuteFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone,
    });
    minuteFormatters.set(timeZone, f);
  }
  const s = f.format(new Date());
  return Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
}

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
