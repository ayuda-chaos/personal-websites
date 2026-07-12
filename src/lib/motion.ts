"use client";

// The shared human breath — motion values pulse to this.
export const BREATH_SECONDS = 6;
export const EASE = [0.16, 1, 0.3, 1] as const;

// Standard scroll-in reveal for framer whileInView.
// No filter here, ever: residual blur(0px) keeps text on a composited layer
// and reads permanently soft.
export const reveal = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE } },
};

export function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
