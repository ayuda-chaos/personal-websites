"use client";

import { useEffect, useRef } from "react";

/**
 * Film grain — VERY subtle. v11: baked MONOCHROME canvas noise instead of the
 * old SVG feTurbulence filter. Turbulence output is colorful until a
 * feColorMatrix desaturates it, and some browser compositing paths leak that
 * chroma — the owner saw RGB confetti on the bright clouds. A canvas where
 * every pixel has equal R=G=B is mathematically colorless on every browser.
 * Generated once on mount (a grainless first frame is invisible at 5%).
 */
export function GrainOverlay() {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    node.style.backgroundImage = `url(${canvas.toDataURL("image/png")})`;
  }, []);

  return (
    <div
      ref={el}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[60]"
      style={{ opacity: 0.05, mixBlendMode: "overlay", backgroundRepeat: "repeat" }}
    />
  );
}
