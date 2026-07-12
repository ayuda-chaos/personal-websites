"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * Inertial scroll via Lenis. Keeps native scrolling (framer useScroll reads
 * real scrollY). Never instantiated under reduced motion — native scroll
 * remains, with `[id] { scroll-margin-top: 72px }` covering anchor offsets.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    // no `anchors`: hash clicks are the view router (Views.tsx), not scrolls
    const lenis = new Lenis({ autoRaf: true });
    // Exposed like window.__startMusic — programmatic scrolls must go through
    // Lenis (native smooth scrollIntoView fights its RAF loop and stalls).
    (window as unknown as { __lenis?: Lenis }).__lenis = lenis;
    return () => {
      delete (window as unknown as { __lenis?: Lenis }).__lenis;
      lenis.destroy();
    };
  }, []);
  return null;
}
