"use client";

import { useEffect, useState } from "react";
import type { RoomHash } from "@/types";

/**
 * The dive veil — the wash of a window's silk that carries you from the
 * house into its room. Mounted OUTSIDE the hub router's keyed wrapper
 * (like CompanionSlot) so it survives the view swap: Hero unmounts at the
 * hash change, and a veil living inside it would vanish mid-transition.
 * Hero dispatches `home-dive-veil` on window click; the veil covers, the
 * hash flips beneath it, the room fades in, the veil lets go.
 */
export function DiveVeil() {
  const [hash, setHash] = useState<RoomHash | null>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    let release: ReturnType<typeof setTimeout> | null = null;
    let clear: ReturnType<typeof setTimeout> | null = null;
    const onDive = (e: Event) => {
      const h = (e as CustomEvent<{ hash: RoomHash }>).detail?.hash;
      if (!h) return;
      if (release) clearTimeout(release);
      if (clear) clearTimeout(clear);
      setHash(h);
      setOn(true);
      // the room needs ~0.64s (zoom) + ~0.45s (its own fade) under the veil
      release = setTimeout(() => setOn(false), 1150);
      clear = setTimeout(() => setHash(null), 2000);
    };
    window.addEventListener("home-dive-veil", onDive);
    return () => {
      window.removeEventListener("home-dive-veil", onDive);
      if (release) clearTimeout(release);
      if (clear) clearTimeout(clear);
    };
  }, []);

  if (!hash) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-30 transition-opacity duration-500 ease-out"
      style={{
        opacity: on ? 1 : 0,
        background: `radial-gradient(120% 100% at 50% 50%, color-mix(in oklab, var(--door-${hash}) 55%, #E9C27E 45%) 0%, color-mix(in oklab, var(--door-${hash}) 85%, #191714 15%) 70%)`,
      }}
    />
  );
}
