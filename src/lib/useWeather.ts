"use client";

import { useEffect, useState } from "react";

export type Weather = {
  temp: number | null;
  condition: string;
  description: string;
  isNight: boolean;
  feels: number | null;
  humidity: number | null;
  wind: number | null;
  windDeg: number | null;
  high: number | null;
  low: number | null;
  sunrise: string | null;
  sunset: string | null;
};

const FALLBACK: Weather = {
  temp: null,
  condition: "Clear",
  description: "updating",
  isNight: false,
  feels: null,
  humidity: null,
  wind: null,
  windDeg: null,
  high: null,
  low: null,
  sunrise: null,
  sunset: null,
};

// Preview override, the ?full precedent: ?wx=Rain&night=1 shows the house in
// any sky on demand (owner preview + headless verification). Read once.
function readOverride(): Partial<Weather> | null {
  if (typeof window === "undefined") return null;
  try {
    const q = new URLSearchParams(window.location.search);
    const wx = q.get("wx");
    const night = q.get("night");
    if (!wx && night === null) return null;
    const o: Partial<Weather> = {};
    if (wx) {
      o.condition = wx.charAt(0).toUpperCase() + wx.slice(1).toLowerCase();
      o.description = o.condition.toLowerCase();
    }
    if (night !== null) o.isNight = night !== "0";
    return o;
  } catch {
    return null;
  }
}
let override: Partial<Weather> | null | undefined;
function getOverride(): Partial<Weather> | null {
  if (override === undefined) override = readOverride();
  return override;
}

/** Live Dallas weather from /api/weather; refreshes every 10 min + on refocus. */
export function useWeather(): Weather {
  const [weather, setWeather] = useState<Weather>(FALLBACK);

  useEffect(() => {
    let alive = true;
    // the ?wx costume is applied HERE, post-hydration — merging it during
    // render made the first client paint disagree with the server's HTML.
    // (microtask: the repo's lint forbids synchronous setState in effects)
    const o = getOverride();
    if (o) queueMicrotask(() => alive && setWeather((w) => ({ ...w, ...o })));
    const load = () =>
      fetch("/api/weather")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (alive && d) setWeather(o ? { ...(d as Weather), ...o } : (d as Weather));
        })
        .catch(() => {});
    load();
    const id = setInterval(load, 10 * 60 * 1000);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => {
      alive = false;
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  return weather;
}
