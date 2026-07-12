"use client";

import { useSyncExternalStore } from "react";
import { LOCATION, TIMEZONE, NOW_UPDATED } from "@/lib/content";
import { useLiveStatus, useNow, agoLabel } from "@/lib/useLiveStatus";
import { useWeather } from "@/lib/useWeather";

function clock() {
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: TIMEZONE,
  }).format(new Date());
}
function subscribe(cb: () => void) {
  const id = setInterval(cb, 1000);
  return () => clearInterval(id);
}

const termBox =
  "rounded border border-border/60 bg-bg/70 px-3 py-2 backdrop-blur-sm shadow-[0_0_12px_-4px_rgba(127,181,138,0.08)]";
const label = "text-[13px] leading-[1.5] text-ink-faint";

export function InstrumentFrame() {
  const time = useSyncExternalStore(subscribe, clock, () => "--:--:--");
  const live = useLiveStatus();
  const ago = agoLabel(live.updatedAt, useNow());
  const weather = useWeather();

  return (
    <div aria-hidden className="gate-chrome pointer-events-none fixed inset-0 z-40">
      {/* top-left — weather + coordinates */}
      <div className={`absolute left-4 top-[68px] hidden flex-col gap-1 sm:flex sm:left-6 sm:top-[76px] ${termBox}`}>
        <div className="flex items-center justify-between gap-4">
          <span className={label}>Dallas</span>
          <span className="flex items-center gap-1.5 text-[13px] text-now">
            <span className="now-dot h-1.5 w-1.5 rounded-full bg-now" />
            live
          </span>
        </div>
        <span className="text-[13px] leading-[1.5] tabular-nums text-ink-soft">
          {weather.temp !== null ? `${weather.temp}°F · ` : ""}{weather.description}
        </span>
        <span className={label}>
          27.7°N 85.3°E → 32.8°N 96.8°W
          <span className="term-cursor ml-1 inline-block h-[10px] w-[5px] translate-y-[1px] bg-now/60" />
        </span>
      </div>

      {/* top-right — live status readout */}
      <div className={`absolute right-4 top-[68px] hidden max-w-[340px] flex-col items-end gap-1 text-right sm:flex sm:right-6 sm:top-[76px] ${termBox}`}>
        <div className="flex w-full items-center justify-between gap-4">
          <span className={label}>Status</span>
          <span className="flex items-center gap-1.5 text-[13px] text-now">
            <span className="now-dot h-1.5 w-1.5 rounded-full bg-now" />
            live
          </span>
        </div>
        <span className="text-[13px] leading-[1.5] tabular-nums text-ink-soft">
          {time} · {LOCATION.toLowerCase()}
        </span>
        <span className="text-[13px] leading-[1.5] text-ink">
          {live.status}
        </span>
        <span className={label}>
          {ago ?? `updated ${NOW_UPDATED.toLowerCase()}`}
          <span className="term-cursor ml-1 inline-block h-[10px] w-[5px] translate-y-[1px] bg-now/60" />
        </span>
      </div>

      {/* bottom-left */}
      <div className={`absolute bottom-4 left-4 hidden sm:block sm:bottom-6 sm:left-6 ${termBox}`}>
        <span className={label}>markets · machines · attention</span>
      </div>

      {/* bottom-right */}
      <div className={`absolute bottom-4 right-4 hidden sm:block sm:bottom-6 sm:right-6 ${termBox}`}>
        <span className={label}>an instrument, not a casino</span>
      </div>
    </div>
  );
}
