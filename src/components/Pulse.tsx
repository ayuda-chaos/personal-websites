"use client";

import { useEffect, useRef } from "react";
import { useWeather } from "@/lib/useWeather";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * The Pulse — the hero's hairline, alive. A 1px trace breathes with the
 * house's real signals (live Dallas weather, day/night) and collapses to a
 * still line when attention lands on it — the site's observer language in its
 * smallest element. The static hairline beneath is the first paint and the
 * reduced-motion / no-JS form; the canvas only ever crossfades in over it.
 */

const H = 14;

// how lively the house feels under each sky (relative to Clear)
const CONDITION_AMP: Record<string, number> = {
  Clear: 1,
  Clouds: 1.35,
  Fog: 0.8,
  Drizzle: 1.6,
  Rain: 1.7,
  Snow: 1.25,
  Thunderstorm: 2.2,
};

export function Pulse() {
  const weather = useWeather();
  return <PulseTrace condition={weather.condition} isNight={weather.isNight} />;
}

/** The trace itself, for a caller that already holds the weather (the home's
 *  "right now" plate) — same signals, no second fetch. */
export function PulseTrace({ condition, isNight }: { condition: string; isNight: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseRef = useRef<HTMLSpanElement>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const level = useRef(1);

  useEffect(() => {
    level.current = (CONDITION_AMP[condition] ?? 1) * (isNight ? 0.7 : 1);
  }, [condition, isNight]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const base = baseRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !base || !wrap || prefersReducedMotion()) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // fluid width (2026-07-25): the trace spans the whole identity column —
    // it IS the rule now, no hairline continuation. Setting canvas.width
    // resets ctx state, so the scale is re-applied on every measure.
    let w = 0;
    const measure = () => {
      w = wrap.clientWidth || 112;
      canvas.width = w * dpr;
      canvas.height = H * dpr;
      ctx.scale(dpr, dpr);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    const accent =
      getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() ||
      "#C77857";

    let raf = 0;
    let att = 0; // 1 = attention has landed → the wave goes still
    let attTarget = 0;
    let amp = 0; // breathes in from the flat hairline on arrival
    let last = performance.now();

    const on = () => (attTarget = 1);
    const off = () => (attTarget = 0);
    wrap.addEventListener("pointerenter", on);
    wrap.addEventListener("pointerleave", off);
    wrap.addEventListener("pointerdown", on);
    wrap.addEventListener("pointerup", off);
    wrap.addEventListener("pointercancel", off);

    const damp = (v: number, t: number, l: number, dt: number) =>
      v + (t - v) * (1 - Math.exp(-l * dt));

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (document.hidden) return;
      const t = now / 1000;
      // noticing is quicker than forgetting
      att = damp(att, attTarget, attTarget > att ? 7 : 2.2, dt);
      amp = damp(amp, level.current * (1 - att), 1.2, dt);
      const breath = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 6));
      ctx.clearRect(0, 0, w, H);
      ctx.beginPath();
      const mid = H / 2;
      for (let x = 0; x <= w; x += 2) {
        const edge = Math.sin((x / w) * Math.PI); // taper flat into both ends
        const y =
          mid +
          edge *
            amp *
            breath *
            2.6 *
            (0.62 * Math.sin(x * 0.112 + t * 0.9) +
              0.38 * Math.sin(x * 0.273 - t * 1.4));
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1;
      ctx.stroke();
      // first drawn frame is a flat line identical to the hairline — seamless swap
      canvas.style.opacity = "1";
      base.style.opacity = "0";
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      wrap.removeEventListener("pointerenter", on);
      wrap.removeEventListener("pointerleave", off);
      wrap.removeEventListener("pointerdown", on);
      wrap.removeEventListener("pointerup", off);
      wrap.removeEventListener("pointercancel", off);
    };
  }, []);

  return (
    <span ref={wrapRef} aria-hidden className="relative block h-[14px] w-full">
      <span
        ref={baseRef}
        className="absolute left-0 right-0 top-1/2 h-px bg-accent/60 transition-opacity duration-1000"
      />
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-1000"
      />
    </span>
  );
}
