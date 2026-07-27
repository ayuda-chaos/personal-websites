"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import {
  SUN_ANCHOR,
  SUN_SCRUB,
  DAY_MIN,
  FALLBACK_RISE,
  FALLBACK_SET,
  TZ,
  isoMin,
  beginSunScrub,
  moveSunScrub,
  endSunScrub,
  effMinutes,
} from "./world/sunScrub";
import { localMinutes } from "./world/constants";
import { HOME_DIVE } from "./world/homeBridge";
import { useWeather } from "@/lib/useWeather";

/**
 * The sun's DOM grab handle (2026-07-23) — the canvas is pointer-events-none,
 * so the grabbable sun is page DOM riding the SUN_ANCHOR projection in a rAF
 * loop (the window-hotspot pattern). Drag scrubs the SCENE through the day;
 * release eases back to now. Pointer-only toy (tabIndex −1, aria-hidden) —
 * it changes nothing the keyboard path needs; every readout keeps real time.
 * Mounted from Hero's hotspot overlay, live tiers only.
 */
export function SunHandle() {
  const weather = useWeather();
  const el = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const drag = useRef<{ id: number; x: number } | null>(null);
  const wx = useRef(weather);
  useEffect(() => {
    wx.current = weather;
  }, [weather]);

  useEffect(() => {
    let raf = 0;
    let lastText = "";
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const n = el.current;
      if (!n) return;
      const hidden = SUN_ANCHOR.vis <= 0.05 || !!HOME_DIVE.hash;
      const s = Math.max(SUN_ANCHOR.size * 1.6, 44);
      n.style.transform = `translate(${SUN_ANCHOR.x - s / 2}px, ${SUN_ANCHOR.y - s / 2}px)`;
      n.style.width = n.style.height = `${s}px`;
      n.style.opacity = hidden ? "0" : "1";
      n.style.pointerEvents = hidden ? "none" : "auto";
      const lb = label.current;
      if (lb) {
        const returning = !SUN_SCRUB.active && SUN_SCRUB.blend > 0.05;
        const text = returning ? "returning to now" : "drag the sun";
        if (text !== lastText) {
          lastText = text;
          lb.textContent = text;
        }
        // while easing home the caption shows itself; otherwise CSS hover owns it
        lb.style.opacity = returning ? "1" : "";
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const arc = () => {
    const w = wx.current;
    return {
      rise: w.sunrise ? isoMin(w.sunrise) : FALLBACK_RISE,
      set: w.sunset ? isoMin(w.sunset) : FALLBACK_SET,
    };
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // synthetic pointers throw — the drag still works uncaptured
    }
    drag.current = { id: e.pointerId, x: e.clientX };
    beginSunScrub(effMinutes(localMinutes(TZ)));
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const dr = drag.current;
    if (!dr || e.pointerId !== dr.id) return;
    const dx = e.clientX - dr.x;
    dr.x = e.clientX;
    // the visible arc spans 0.6 × viewport width (NDC −0.7 → 0.5), and the
    // current half of the day maps onto it — pure dx→minutes, so the gesture
    // survives the body teleporting between the day and night arcs
    const { rise, set } = arc();
    const dayLen = Math.max(set - rise, 60);
    const m = SUN_SCRUB.minutes;
    const inDay = m >= rise && m < set;
    const segLen = inDay ? dayLen : DAY_MIN - dayLen;
    moveSunScrub(m + dx * (segLen / (0.6 * window.innerWidth)));
  };
  const onUp = () => {
    drag.current = null;
    endSunScrub();
  };

  return (
    <div
      ref={el}
      className="sun-handle"
      tabIndex={-1}
      aria-hidden
      data-no-drag
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
    >
      <span ref={label} className="sun-handle-label">
        drag the sun
      </span>
    </div>
  );
}
