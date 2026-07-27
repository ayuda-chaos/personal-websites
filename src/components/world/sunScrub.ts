import * as THREE from "three";

/**
 * Drag the sun (2026-07-23): the scene's time-of-day can be scrubbed by
 * grabbing the sun/moon; release eases back to real time. Module bridge in
 * the homeBridge mold — frame loops read, exported mutators write, never
 * React state. THE RULE: this scrubs SCENE MOOD ONLY. Clocks, weather plate,
 * Notion status, HouseMemory, Journey's terminator all keep real time —
 * "scene mood may approximate, readouts never do." SkyScene owns the blend
 * tick (above its visibility early-out, so the return-to-now self-heals even
 * off-stage); Atmosphere + HomeScene consume via effMinutes/effNight, which
 * fall back to real time whenever the tick goes stale.
 */

export const TZ = "America/Chicago";
export const DAY_MIN = 24 * 60;
// mood fallbacks when the API is offline (the sky may approximate)
export const FALLBACK_RISE = 6 * 60 + 30;
export const FALLBACK_SET = 20 * 60 + 30;

export function isoMin(iso: string): number {
  return Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));
}

export const SUN_SCRUB = {
  active: 0, // 1 while the handle is gripped
  minutes: 0, // the scrubbed target time
  blend: 0, // 0 = real time, 1 = fully scrubbed
  eff: 0, // blended minutes-of-day
  night: 0, // blended night factor 0..1
  wrote: 0, // performance.now() of the last tick — staleness guard
};

// the sun/moon's screen position (px), written by SkyScene each frame for
// the DOM grab handle (NOT in HOME_ANCHORS — HomeScene wipes that table
// wholesale whenever the house is down)
export const SUN_ANCHOR = { x: 0, y: 0, vis: 0, size: 0 };

export function beginSunScrub(startMinutes: number) {
  SUN_SCRUB.active = 1;
  SUN_SCRUB.minutes = wrap(startMinutes);
}
export function moveSunScrub(minutes: number) {
  SUN_SCRUB.minutes = wrap(minutes);
}
export function endSunScrub() {
  SUN_SCRUB.active = 0;
}
export function writeSunAnchor(a: { x: number; y: number; vis: number; size: number }) {
  SUN_ANCHOR.x = a.x;
  SUN_ANCHOR.y = a.y;
  SUN_ANCHOR.vis = a.vis;
  SUN_ANCHOR.size = a.size;
}

const wrap = (m: number) => ((m % DAY_MIN) + DAY_MIN) % DAY_MIN;

// shortest-path interpolation on the 24h circle
function circLerp(a: number, b: number, t: number): number {
  const diff = ((b - a + DAY_MIN * 1.5) % DAY_MIN) - DAY_MIN / 2;
  return wrap(a + diff * t);
}

// day-ness of a minute against today's arc, ±25min twilight easing
function dayness(m: number, rise: number, set: number): number {
  const up = THREE.MathUtils.smoothstep(m, rise - 25, rise + 25);
  const down = 1 - THREE.MathUtils.smoothstep(m, set - 25, set + 25);
  return Math.min(up, down);
}

/** SkyScene calls this once per frame, above its visibility early-out. */
export function tickSunScrub(
  d: number,
  realMinutes: number,
  weatherNight: number,
  rise: number,
  set: number,
) {
  const target = SUN_SCRUB.active ? 1 : 0;
  // grip fast; release eases home over ~2.5s — the "returning to now" tail
  SUN_SCRUB.blend = THREE.MathUtils.damp(
    SUN_SCRUB.blend,
    target,
    SUN_SCRUB.active ? 8 : 1.2,
    d,
  );
  SUN_SCRUB.eff = circLerp(realMinutes, SUN_SCRUB.minutes, SUN_SCRUB.blend);
  const scrubNight = 1 - dayness(SUN_SCRUB.eff, rise, set);
  SUN_SCRUB.night = weatherNight * (1 - SUN_SCRUB.blend) + scrubNight * SUN_SCRUB.blend;
  SUN_SCRUB.wrote = performance.now();
}

const stale = () =>
  SUN_SCRUB.blend < 0.001 ||
  (typeof performance !== "undefined" && performance.now() - SUN_SCRUB.wrote > 250);

/** Blended minutes-of-day; hands back real time when idle or the tick stalls. */
export function effMinutes(realFallback: number): number {
  return stale() ? realFallback : SUN_SCRUB.eff;
}
/** Blended night factor 0..1; real weather night when idle or stalled. */
export function effNight(weatherNight: number): number {
  return stale() ? weatherNight : SUN_SCRUB.night;
}

// dev aid (the __homeAnchors precedent): headless tests scrub without
// synthesizing pointer events
declare global {
  interface Window {
    __sunScrub?: {
      state: typeof SUN_SCRUB;
      anchor: typeof SUN_ANCHOR;
      begin: typeof beginSunScrub;
      move: typeof moveSunScrub;
      end: typeof endSunScrub;
    };
  }
}
if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
  window.__sunScrub = {
    state: SUN_SCRUB,
    anchor: SUN_ANCHOR,
    begin: beginSunScrub,
    move: moveSunScrub,
    end: endSunScrub,
  };
}
