"use client";

import type { MouseEvent } from "react";
import Image from "next/image";
import { HERO_ART_ALT } from "@/lib/content";
import { prefersReducedMotion } from "@/lib/motion";

const MAX_TILT = 13; // degrees

// The collage as a 3D card: flips in on entrance (CSS, gated on gate-open),
// then tilts toward the cursor — a nod to the "Go ahead, touch the art" inside it.
export function CollageCard() {
  function onMove(e: MouseEvent<HTMLDivElement>) {
    if (prefersReducedMotion()) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `rotateX(${(-py * MAX_TILT).toFixed(2)}deg) rotateY(${(px * MAX_TILT).toFixed(2)}deg)`;
  }
  function onLeave(e: MouseEvent<HTMLDivElement>) {
    e.currentTarget.style.transform = "rotateX(0deg) rotateY(0deg)";
  }

  return (
    <div style={{ perspective: "900px" }}>
      <div className="collage-anim">
        <div
          onMouseMove={onMove}
          onMouseLeave={onLeave}
          className="rounded-[3px] border border-border bg-bg-2 p-2 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] transition-transform duration-300 ease-out will-change-transform sm:p-3"
        >
          <Image
            src="/images/full-circle.jpg"
            alt={HERO_ART_ALT}
            width={864}
            height={1200}
            priority
            className="block h-auto w-[240px] rounded-[1px] sm:w-[280px]"
          />
        </div>
      </div>
    </div>
  );
}
