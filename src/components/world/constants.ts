/** World camera — GateClouds/SkyScene NDC math depends on these. Mirrored as
 * literals in WorldCanvas's <Canvas camera> — keep the two in sync. */
export const CAMERA_Z = 11;
export const CAMERA_FOV = 46;

/** The entrance should feel like a threshold, not a loading screen.
 *  Pacing rebuilt on omswami.com's choreography (decoded from their bundle):
 *  two acts — the copy lifts away first, THEN the field parts and the camera
 *  travels through, ~3.4s total where v29 spent 1.26s. */
export const GATE_DIVE_S = 2.6;
export const GATE_DISMISS_MS = 3300;
/** The gate world condenses out of black on first paint (their clouds_set
 *  fade-in, 1.5s power3.out). */
export const GATE_ARRIVE_S = 1.7;
/** "Preparing the world" is a beat, not a spinner: even when every asset and
 *  shader lands early, the reveal holds to this floor so the condensation
 *  reads as staging instead of a race. On slow systems the wait simply runs
 *  past it — the floor never extends a genuinely long load. */
export const GATE_MIN_PREPARE_MS = 4200;
/** Enter is withheld until the world has actually compiled (their
 *  `body.wait` contract — the button rises only when everything behind the
 *  door exists). A hard ceiling arms it anyway: a slow network must never
 *  trap a visitor on the doorstep. Sized past the prepare floor plus the
 *  compile ceiling so the escape hatch stays an escape hatch. */
export const GATE_ARM_TIMEOUT_MS = 9000;
/** If the canvas never reaches a painted frame, drop to the CSS threshold
 *  instead of leaving the visitor staring at a dead loader. */
export const GATE_BOOT_WATCHDOG_MS = 6000;

/** `userData` for scene roots the arrival reveals: HomeScene compiles them and
 *  uploads their textures behind the gate (compile() skips hidden objects). */
export const WARM = { warm: true };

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

/** The Journey flight (v34): share of the 0→1 `journeyFlight` spent on leg 1,
 *  Bardiya → Kathmandu. Time, not distance — the hop is ~3.5° of a ~120°
 *  route, so an arc-length split would flash it past. Journey.tsx's stop
 *  targets and JourneyScene's ship both read this. */
export const JOURNEY_LEG1 = 0.3;
