"use client";

import { useEffect } from "react";
import { animate } from "framer-motion";
import { useWorld } from "./WorldProvider";
import { GATE_ARRIVE_S, GATE_DIVE_S } from "./constants";

/**
 * The gate's world-side timeline, in omswami.com's two-beat pacing:
 *   arrive — once the canvas has painted a frame, the field, mist, and door
 *            condense out of black (their clouds_set fade-in). Replayable:
 *            re-entering the gate resets to black first.
 *   dive   — Enter parts the field (dive → GateField's aperture opens,
 *            GateMist streams past the camera, GateDoor swings through) and
 *            the calm page lies beneath.
 */
export function GateChoreo() {
  const { gatePhase, setGatePhase, gateReady, arrive, dive } = useWorld();

  useEffect(() => {
    if (gatePhase !== "pending" || !gateReady) return;
    if (arrive.get() >= 1) return;
    const anim = animate(arrive, 1, {
      duration: GATE_ARRIVE_S,
      delay: 0.12,
      ease: [0.16, 1, 0.3, 1],
    });
    return () => anim.stop();
  }, [gatePhase, gateReady, arrive]);

  useEffect(() => {
    if (gatePhase !== "diving") return;
    // Asset readiness can change mid-entry on a phone. Depend on the stable
    // motion values so those updates never restart the animation or its timer.
    const anim = animate(dive, 1, { duration: GATE_DIVE_S, ease: [0.22, 1, 0.36, 1] });
    const t = setTimeout(() => {
      dive.set(0); // reset while invisible
      setGatePhase("open");
    }, GATE_DIVE_S * 1000 + 80);
    return () => {
      anim.stop();
      clearTimeout(t);
    };
  }, [gatePhase, setGatePhase, dive]);

  return null;
}
