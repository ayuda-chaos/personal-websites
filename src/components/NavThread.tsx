"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * v28 — the Orbit Thread becomes the field's edge. At rest the nav's thread
 * is a living interference wave (the superintelligence medium: "everywhere,
 * all possibilities at once"). v28b — attention collapses it LOCALLY: a
 * stillness well opens around the cursor (or the focused link) and glides
 * with it — where you look, form; everywhere else, possibility. The
 * double-slit proper, at masthead scale. While AT-01 reasons
 * (html.at01-thinking, the dial's own signal) the medium detunes and lifts:
 * the thinking is within everything. The stroke carries a 22% trace of the
 * active room's silk (--nav-silk) — one medium, tinted by where you stand.
 *
 * The static .nav-thread hairline beneath is the first paint and the
 * reduced-motion / no-JS form; the canvas crossfades over it (the Pulse
 * recipe — its first drawn frame is a flat line, so the swap is seamless).
 * v13 ratio law: the wave must stay dimmer than the node — the medium never
 * outshines the collapsed form.
 */

const H = 11; // canvas height; its midline sits on the thread's 13.5px line

export function NavThread() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseRef = useRef<HTMLElement>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const base = baseRef.current;
    const wrap = wrapRef.current;
    // the wave listens for attention on the whole links row
    const row = wrap?.parentElement;
    if (!canvas || !base || !wrap || !row || prefersReducedMotion()) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let w = 0;
    const measure = () => {
      w = wrap.clientWidth;
      canvas.width = Math.max(w, 1) * dpr;
      canvas.height = H * dpr;
      ctx.scale(dpr, dpr);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    const gold =
      getComputedStyle(document.documentElement).getPropertyValue("--cloud-light").trim() ||
      "#f0c27a";
    // v28b room resonance: the wave carries a trace of the active room's silk
    // — one medium, tinted by where you stand. Re-read on hashchange only.
    const hexRgb = (h: string): [number, number, number] | null => {
      const m = /^#?([0-9a-f]{6})$/i.exec(h.trim());
      if (!m) return null;
      const n = parseInt(m[1], 16);
      return [n >> 16, (n >> 8) & 255, n & 255];
    };
    const goldRgb = hexRgb(gold) ?? [240, 194, 122];
    let stroke = gold;
    let tintTimer = 0;
    const retint = () => {
      // deferred past React's commit — a synchronous read on hashchange sees
      // the PREVIOUS room's --nav-silk (the style updates on re-render)
      window.clearTimeout(tintTimer);
      tintTimer = window.setTimeout(() => {
        const nav = row.closest("nav");
        const silk = nav ? getComputedStyle(nav).getPropertyValue("--nav-silk").trim() : "";
        const s = hexRgb(silk);
        stroke = s
          ? `rgb(${Math.round(goldRgb[0] * 0.78 + s[0] * 0.22)}, ${Math.round(goldRgb[1] * 0.78 + s[1] * 0.22)}, ${Math.round(goldRgb[2] * 0.78 + s[2] * 0.22)})`
          : gold;
      }, 90);
    };
    retint();
    window.addEventListener("hashchange", retint);

    let raf = 0;
    let att = 0; // 1 = attention rests on the row (pointer or keyboard)
    let attTarget = 0;
    let px = -1; // the well's center — where attention actually is, in wrap x
    let pxDrawn = -1;
    let amp = 0;
    let think = 0;
    let last = performance.now();

    // v28b local collapse: attention doesn't still the whole medium — it
    // opens a stillness well AROUND itself that follows the cursor. Where
    // you look, form; everywhere else, possibility (the double-slit proper).
    const wrapLeft = () => wrap.getBoundingClientRect().left;
    const move = (e: PointerEvent) => {
      attTarget = 1;
      px = e.clientX - wrapLeft();
    };
    const off = () => (attTarget = 0);
    const focusWell = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el?.classList?.contains("nav-link")) return;
      const r = el.getBoundingClientRect();
      attTarget = 1;
      px = r.left + r.width / 2 - wrapLeft();
    };
    row.addEventListener("pointermove", move);
    row.addEventListener("pointerleave", off);
    row.addEventListener("focusin", focusWell);
    row.addEventListener("focusout", off);

    const damp = (v: number, t: number, l: number, dt: number) =>
      v + (t - v) * (1 - Math.exp(-l * dt));

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (document.hidden || w < 40) return; // display:none below 1024 → skip
      const t = now / 1000;
      // noticing is quicker than forgetting (the Pulse's asymmetry)
      att = damp(att, attTarget, attTarget > att ? 7 : 2.2, dt);
      // the well glides after the cursor rather than teleporting
      pxDrawn = pxDrawn < 0 ? px : damp(pxDrawn, px, 14, dt);
      const thinking = document.documentElement.classList.contains("at01-thinking") ? 1 : 0;
      think = damp(think, thinking, 2.5, dt);
      // the medium widens while he reasons; local attention still wins locally
      amp = damp(amp, 1 + 0.65 * think, 1.2, dt);
      const drift = 1 + 0.5 * think;
      ctx.clearRect(0, 0, w, H);
      ctx.beginPath();
      const mid = H / 2;
      for (let x = 0; x <= w; x += 2) {
        const edge = Math.sin((x / w) * Math.PI);
        // the stillness well: gaussian collapse around the attention point
        const d = x - pxDrawn;
        let well = att * Math.exp(-(d * d) / (2 * 95 * 95));
        // collapse means STILL — a readable ~78px plateau of true form under
        // the attention point, smooth possibility beyond it
        if (well > 0.92) well = 1;
        // three detuned waves — the field's interference vocabulary
        const y =
          mid +
          edge *
            amp *
            (1 - well) *
            2.4 *
            (0.5 * Math.sin(x * 0.081 + t * 0.62 * drift) +
              0.32 * Math.sin(x * 0.194 - t * 0.47 * drift) +
              0.18 * Math.sin(x * 0.049 + t * 0.3 * drift));
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = stroke;
      ctx.globalAlpha = 0.34; // well under the node — the medium stays dim
      ctx.lineWidth = 1;
      ctx.stroke();
      canvas.style.opacity = "1";
      base.style.opacity = "0";
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.clearTimeout(tintTimer);
      window.removeEventListener("hashchange", retint);
      row.removeEventListener("pointermove", move);
      row.removeEventListener("pointerleave", off);
      row.removeEventListener("focusin", focusWell);
      row.removeEventListener("focusout", off);
    };
  }, []);

  return (
    <>
      <i ref={baseRef} className="nav-thread" aria-hidden style={{ transition: "opacity 1000ms ease" }} />
      <span ref={wrapRef} aria-hidden className="nav-thread-wave">
        <canvas ref={canvasRef} />
      </span>
    </>
  );
}
