"use client";

import { useEffect } from "react";
import { animate } from "framer-motion";
import { useWorld } from "./WorldProvider";

const DIVE_S = 2.25;

/**
 * The gate's world-side timeline: Enter parts the clouds (dive → GateClouds
 * flies them radially out) and the calm page lies beneath.
 */
export function GateChoreo() {
  const world = useWorld();
  const { gatePhase, setGatePhase } = world;

  useEffect(() => {
    if (gatePhase !== "diving") return;
    const anim = animate(world.dive, 1, { duration: DIVE_S, ease: [0.22, 1, 0.36, 1] });
    const t = setTimeout(() => {
      world.dive.set(0); // reset while invisible
      setGatePhase("open");
    }, DIVE_S * 1000 + 100);
    return () => {
      anim.stop();
      clearTimeout(t);
    };
  }, [gatePhase, setGatePhase, world]);

  return null;
}
