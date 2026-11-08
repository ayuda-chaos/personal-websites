"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { motionValue, type MotionValue } from "framer-motion";
import { computeTier, type Tier } from "./useQualityTier";
import { GATE_MIN_PREPARE_MS } from "./constants";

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
/** Staged load: assets still in flight → decoded + shaders warming → settled. */
export type WorldPhase = "preparing" | "warming" | "ready";

type World = {
  tier: Tier;
  /** False during the SSR/off assumption window, true once computeTier() ran.
   *  The gate must not arm Enter or show the off-tier copy before this — the
   *  unresolved window used to flash "Lightweight entrance" + an armed
   *  button on every load (caught live). */
  tierReady: boolean;
  /** Flip the world off (reduced motion at runtime, WebGL context loss). */
  degrade: () => void;
  gatePhase: GatePhase;
  setGatePhase: (p: GatePhase) => void;
  /** The lightweight gate shader + door have painted at least one frame. */
  gateReady: boolean;
  setGateReady: (ready: boolean) => void;
  /** Critical home textures are decoded and their shaders are warmed. */
  worldReady: boolean;
  setWorldReady: (ready: boolean) => void;
  /** Which beat of the staged load the world is in (drives the gate copy). */
  worldPhase: WorldPhase;
  setWorldPhase: (phase: WorldPhase) => void;
  /** worldReady held to the GATE_MIN_PREPARE_MS floor — the gate shows
   *  "World ready" and arms Enter on this, never on the raw compile flag, so
   *  fast systems still get the full staged reveal. */
  revealReady: boolean;
  /** Per-section scroll progress, 0 = section top at viewport bottom, 1 = bottom at top. */
  progress: Record<SectionId, MotionValue<number>>;
  /** Pointer in NDC: x right, y up, both -1..1. */
  pointer: { x: MotionValue<number>; y: MotionValue<number> };
  scrollY: MotionValue<number>;
  /** 0 = the field drifts freely, 1 = attention has stilled it (RawThoughts). */
  stillness: MotionValue<number>;
  /** 0→1: the gate world condenses out of black once the canvas has painted. */
  arrive: MotionValue<number>;
  /** 0→1: on Enter, the gate clouds part radially past the camera. */
  dive: MotionValue<number>;
  /** 0→1: where the Journey flight is — 0 Bardiya, LEG1 Kathmandu, 1 Dallas.
   *  Journey.tsx animates it to the active chapter's stop; the scene's ship,
   *  trail and markers and the DOM FlightBar all read this ONE value (v34). */
  journeyFlight: MotionValue<number>;
  /** 0→1: where the Vipassana body scan is (v35) — Mind.tsx feeds it from a
   *  LOCAL scroll over its sticky stage (exactly 0..1; `progress.mind` only
   *  ever reached ≈0.29→0.75 in the hub). MindScene + the layer labels read it. */
  mindScan: MotionValue<number>;
  /** 0→3: which project the Work exhibition is focused on (v35) — Work.tsx
   *  animates it to the card crossing the reading band; WorkScene slides its
   *  carousel by it and the DOM ticks follow it. One input. */
  workFocus: MotionValue<number>;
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
  // so the HTML paints before the canvas boots. tierReady marks the end of
  // the assumption window so consumers don't act on the guess.
  const [tier, setTier] = useState<Tier>("off");
  const [tierReady, setTierReady] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setTier(computeTier());
      setTierReady(true);
    });
    return () => cancelAnimationFrame(raf);
  }, []);
  const [gateReady, setGateReady] = useState(false);
  const [worldReady, setWorldReady] = useState(false);
  const [worldPhase, setWorldPhase] = useState<WorldPhase>("preparing");
  const [revealReady, setRevealReady] = useState(false);
  // when the live gate took the stage — the prepare floor is measured from
  // here so a visitor who replays (?intro) mid-session isn't re-held
  const gateBootAt = useRef(0);
  const degrade = useCallback(() => {
    setTier("off");
    setGateReady(false);
    setWorldReady(false);
    setWorldPhase("preparing");
    setRevealReady(false);
  }, []);

  const [gatePhase, setGatePhase] = useState<GatePhase>("open");

  useEffect(() => {
    if (gatePhase === "pending" && !gateBootAt.current) {
      gateBootAt.current = performance.now();
    }
  }, [gatePhase]);

  // The reveal is held, never the work: the engine reports ready when it is,
  // but the gate only shows "World ready" + arms Enter once the preparing
  // beat has had its GATE_MIN_PREPARE_MS moment (or immediately, on systems
  // where loading genuinely took longer). This is the deliberate long-beat
  // the reference site gets from always loading a full asset pack — we get
  // the same pacing while actually finishing early on fast machines.
  useEffect(() => {
    if (!worldReady || revealReady) return;
    const wait = Math.max(0, gateBootAt.current + GATE_MIN_PREPARE_MS - performance.now());
    const t = window.setTimeout(() => setRevealReady(true), wait);
    return () => window.clearTimeout(t);
  }, [revealReady, worldReady]);

  const values = useMemo(
    () => ({
      progress: Object.fromEntries(
        SECTION_IDS.map((id) => [id, motionValue(0)]),
      ) as Record<SectionId, MotionValue<number>>,
      pointer: { x: motionValue(0), y: motionValue(0) },
      scrollY: motionValue(0),
      stillness: motionValue(0),
      arrive: motionValue(0),
      dive: motionValue(0),
      journeyFlight: motionValue(0),
      mindScan: motionValue(0),
      workFocus: motionValue(0),
      earthSpin: { x: motionValue(0), y: motionValue(0), dragging: motionValue(0) },
      houseSpin: { x: motionValue(0), y: motionValue(0), dragging: motionValue(0) },
      mindSpin: { x: motionValue(0), y: motionValue(0), dragging: motionValue(0) },
    }),
    [],
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      // the lean follows a hovering cursor. A finger has no hover: every
      // scroll swipe used to yank the camera toward where it touched down
      // and leave it there, so touch keeps the world at rest.
      if (e.pointerType === "touch") return;
      values.pointer.x.set((e.clientX / window.innerWidth) * 2 - 1);
      values.pointer.y.set(-((e.clientY / window.innerHeight) * 2 - 1));
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [values]);

  const world = useMemo<World>(
    () => ({
      tier,
      tierReady,
      degrade,
      gatePhase,
      setGatePhase,
      gateReady,
      setGateReady,
      worldReady,
      setWorldReady,
      worldPhase,
      setWorldPhase,
      revealReady,
      ...values,
    }),
    [tier, tierReady, degrade, gatePhase, gateReady, worldReady, worldPhase, revealReady, values],
  );

  return <WorldContext.Provider value={world}>{children}</WorldContext.Provider>;
}
