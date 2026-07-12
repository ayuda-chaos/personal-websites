"use client";

import { useEffect, useState } from "react";

export type Weather = {
  temp: number | null;
  condition: string;
  description: string;
  isNight: boolean;
};

const FALLBACK: Weather = {
  temp: null,
  condition: "Clear",
  description: "dallas",
  isNight: false,
};

/** Live Dallas weather from /api/weather; refreshes every 10 min + on refocus. */
export function useWeather(): Weather {
  const [weather, setWeather] = useState<Weather>(FALLBACK);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/weather")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (alive && d) setWeather(d as Weather);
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
