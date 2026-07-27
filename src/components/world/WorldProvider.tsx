"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { motionValue, type MotionValue } from "framer-motion";
import { computeTier, type Tier } from "./useQualityTier";

/** Sections the world listens to. Each drives one scene's 0→1 progress. */
export const SECTION_IDS = [
  "hero",
  "about",
  "journey",
  "machine",
  "mind",
  "writing",
  "thoughts",
  "work",
  "links",
] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export type GatePhase = "pending" | "diving" | "open";

type World = {
  tier: Tier;
  /** Flip the world off (reduced motion at runtime, WebGL context loss). */
  degrade: () => void;
  gatePhase: GatePhase;
  setGatePhase: (p: GatePhase) => void;
  /** Per-section scroll progress, 0 = section top at viewport bottom, 1 = bottom at top. */
  progress: Record<SectionId, MotionValue<number>>;
  /** Pointer in NDC: x right, y up, both -1..1. */
  pointer: { x: MotionValue<number>; y: MotionValue<number> };
  scrollY: MotionValue<number>;
  /** 0 = the field drifts freely, 1 = attention has stilled it (RawThoughts). */
  stillness: MotionValue<number>;
  /** 0→1: on Enter, the gate clouds part radially past the camera. */
  dive: MotionValue<number>;
  /** Manual Earth rotation from dragging the Journey stage; y unbounded, x clamped ±0.9 at write time. */
  earthSpin: { x: MotionValue<number>; y: MotionValue<number>; dragging: MotionValue<number> };
  /** Manual house orbit from dragging the home stage; y unbounded, x clamped ±0.35 at write time. */
  houseSpin: { x: MotionValue<number>; y: MotionValue<number>; dragging: MotionValue<number> };
  /** Manual brain rotation from dragging the Mind stage; y unbounded, x clamped ±0.35 at write time. */
  mindSpin: { x: MotionValue<number>; y: MotionValue<number>; dragging: MotionValue<number> };
};

const WorldContext = createContext<World | null>(null);

export function useWorld(): World {
  const w = useContext(WorldContext);
  if (!w) throw new Error("useWorld must be used inside <WorldProvider>");
  return w;
}

export function WorldProvider({ children }: { children: ReactNode }) {
  // Starts "off" (matches the server render), upgrades a frame after mount
  // so the HTML paints before the canvas boots.
  const [tier, setTier] = useState<Tier>("off");
  useEffect(() => {
    const raf = requestAnimationFrame(() => setTier(computeTier()));
    return () => cancelAnimationFrame(raf);
  }, []);
  const degrade = useCallback(() => setTier("off"), []);

  const [gatePhase, setGatePhase] = useState<GatePhase>("open");

  const values = useMemo(
    () => ({
      progress: Object.fromEntries(
        SECTION_IDS.map((id) => [id, motionValue(0)]),
      ) as Record<SectionId, MotionValue<number>>,
      pointer: { x: motionValue(0), y: motionValue(0) },
      scrollY: motionValue(0),
      stillness: motionValue(0),
      dive: motionValue(0),
      earthSpin: { x: motionValue(0), y: motionValue(0), dragging: motionValue(0) },
      houseSpin: { x: motionValue(0), y: motionValue(0), dragging: motionValue(0) },
      mindSpin: { x: motionValue(0), y: motionValue(0), dragging: motionValue(0) },
    }),
    [],
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      values.pointer.x.set((e.clientX / window.innerWidth) * 2 - 1);
      values.pointer.y.set(-((e.clientY / window.innerHeight) * 2 - 1));
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [values]);

  const world = useMemo<World>(
    () => ({ tier, degrade, gatePhase, setGatePhase, ...values }),
    [tier, degrade, gatePhase, values],
  );

  return <WorldContext.Provider value={world}>{children}</WorldContext.Provider>;
}
