"use client";

import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { EffectComposer as PostEffectComposer, Bloom, N8AO, SMAA, ToneMapping } from "@react-three/postprocessing";
import { EffectComposer, ToneMappingMode } from "postprocessing";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { Atmosphere } from "./Atmosphere";
import { KTX2Support, TextureFallback } from "./assetPipeline";
import { Backdrop } from "./Backdrop";
import { CAMERA_Z } from "./constants";
import { GateField } from "./GateField";
import { GateMist } from "./GateMist";
import { GateDoor } from "./GateDoor";
import { FieldScene } from "./scenes/FieldScene";
import { SkyScene } from "./scenes/SkyScene";
import { useWorld } from "./WorldProvider";

// The threshold renders from a small critical chunk. On phones, room worlds
// wait until after entry so they do not compete with the door and villa.
const GroundsScene = lazy(() =>
  import("./scenes/GroundsScene").then((module) => ({ default: module.GroundsScene })),
);
const HomeScene = lazy(() =>
  import("./scenes/HomeScene").then((module) => ({ default: module.HomeScene })),
);
const JourneyScene = lazy(() =>
  import("./scenes/JourneyScene").then((module) => ({ default: module.JourneyScene })),
);
const MindScene = lazy(() =>
  import("./scenes/MindScene").then((module) => ({ default: module.MindScene })),
);
const WorkScene = lazy(() =>
  import("./scenes/WorkScene").then((module) => ({ default: module.WorkScene })),
);

// the desktop grounds hide themselves below 768px — don't download, decode
// and build ~9k grass blades on a phone just to hide them
const WIDE = "(min-width: 768px)";
const subscribeWide = (cb: () => void) => {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const readWide = () => window.matchMedia(WIDE).matches;

/** Subtle pointer parallax — the world leans toward your attention. Enter at
 *  the gate pushes the camera through the aperture and back to rest. */
function CameraRig() {
  const world = useWorld();
  useFrame((state, dt) => {
    const cam = state.camera;
    cam.position.x = THREE.MathUtils.damp(cam.position.x, world.pointer.x.get() * 0.6, 2, dt);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, world.pointer.y.get() * 0.35, 2, dt);
    // THE ARRIVAL MUST END WHERE IT STARTED. `CAMERA_Z - dive * 1.4` read the
    // dive monotonically, so the camera was still closing in at 2.25s and
    // then GateChoreo's `dive.set(0)` snapped the target back to CAMERA_Z —
    // the house appeared to zoom out right after the gate cleared (owner
    // report; visible in the screencast). This curve goes IN and back OUT
    // within the dive itself: 0 at dive 0, one brief push, 0 again at dive 1, so
    // the reset is a no-op and there is no discontinuity to see. The exponent
    // places the closest point where the veil actually clears — raising it
    // pushes the peak later, lowering it earlier.
    const push = Math.sin(Math.pow(THREE.MathUtils.clamp(world.dive.get(), 0, 1), 4.6) * Math.PI);
    cam.position.z = THREE.MathUtils.damp(cam.position.z, CAMERA_Z - push * 1.6, 3, dt);
    cam.lookAt(0, 0, 0);
  });
  return null;
}

/** Build the full-quality post stack while the entrance still covers the
 *  world. The first N8AO/SMAA render compiles a sizeable shader graph; paying
 *  that cost after the door disappears creates a visible desktop freeze. */
function PostEffects({
  active,
  prepare,
  ambientOcclusion,
  onPrepared,
}: {
  active: boolean;
  prepare: boolean;
  ambientOcclusion: boolean;
  onPrepared: () => void;
}) {
  const composer = useRef<EffectComposer>(null);
  const ambientPass = useRef<{ enabled: boolean } | null>(null);
  const prepared = useRef(false);

  useEffect(() => {
    if (ambientPass.current) ambientPass.current.enabled = ambientOcclusion;
  }, [ambientOcclusion]);

  useFrame((state, delta) => {
    if (active) return;
    if (!prepare || prepared.current || !composer.current) {
      // A positive render priority makes R3F skip its automatic render —
      // this subscriber owns the frame. While the post stack is still
      // warming (or worldReady never arrives), the scene must still paint:
      // an early return here left the canvas permanently black (caught
      // live — the gate, the door, the world, all dead behind the shell).
      // If prepare never comes this keeps the whole site rendering at
      // raw quality instead of a void.
      state.gl.render(state.scene, state.camera);
      return;
    }
    prepared.current = true;
    composer.current.render(delta);
    onPrepared();
  }, 2);

  return (
    <PostEffectComposer ref={composer} enabled={active}>
      <N8AO
        ref={ambientPass}
        halfRes
        aoRadius={1.4}
        intensity={2.1}
        distanceFalloff={0.7}
        color="#0d0a08"
      />
      <Bloom intensity={0.55} luminanceThreshold={0.8} luminanceSmoothing={0.3} mipmapBlur />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </PostEffectComposer>
  );
}

export default function WorldCanvas() {
  const world = useWorld();
  const full = world.tier === "full";
  const atGate = world.gatePhase !== "open";
  const [effectsPrepared, setEffectsPrepared] = useState(false);
  const [deferredPreparation, setDeferredPreparation] = useState(false);
  const [roomsReady, setRoomsReady] = useState(() => window.location.hash.length > 1);
  // lite = phones: no post stack, so edges come from native MSAA (near-free on
  // tile GPUs) and resolution steps up after the gate like desktop's does —
  // until the frame rate says otherwise
  const [settled, setSettled] = useState(false);
  const [lowDpr, setLowDpr] = useState(false);
  const wide = useSyncExternalStore(subscribeWide, readWide, () => false);
  const [rendererError, setRendererError] = useState<Error | null>(null);
  const createRenderer = useCallback(async (defaults: THREE.WebGLRendererParameters) => {
    try {
      // full keeps antialias off: SMAA finishes its composer output
      return new THREE.WebGLRenderer({ ...defaults, antialias: !full, powerPreference: "high-performance" });
    } catch (error) {
      // R3F configures the renderer asynchronously. Bring initialization
      // failures back into React so WorldBoundary can preserve the HTML site.
      setRendererError(error instanceof Error ? error : new Error(String(error)));
      // Do not reject R3F's unhandled configure promise. Initialization stays
      // suspended until the boundary unmounts this failed canvas next render.
      return new Promise<THREE.WebGLRenderer>(() => {});
    }
  }, [full]);

  // The arrival (house rise + windows lighting) owns the first ~2s after the
  // gate. Nothing heavy may start inside it: settled = that window + an idle.
  useEffect(() => {
    if (settled || world.gatePhase !== "open") return;
    let idle = 0;
    const timer = window.setTimeout(() => {
      const ric = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 300));
      idle = ric(() => setSettled(true), { timeout: 1500 } as IdleRequestOptions);
    }, 2000);
    return () => {
      window.clearTimeout(timer);
      (window.cancelIdleCallback ?? window.clearTimeout)(idle);
    };
  }, [settled, world.gatePhase]);

  // A direct room link or navigation always wins over the background delay.
  useEffect(() => {
    if (roomsReady) return;
    const onNavigate = () => setRoomsReady(true);
    window.addEventListener("hashchange", onNavigate);
    return () => window.removeEventListener("hashchange", onNavigate);
  }, [roomsReady]);
  const roomsOn = full || roomsReady || settled;

  useEffect(() => {
    document.documentElement.classList.toggle("world-effects-ready", effectsPrepared);
    return () => document.documentElement.classList.remove("world-effects-ready");
  }, [effectsPrepared]);

  useEffect(() => {
    if (world.gatePhase !== "open" || effectsPrepared || !world.worldReady) {
      return;
    }
    const timer = window.setTimeout(() => setDeferredPreparation(true), 900);
    return () => window.clearTimeout(timer);
  }, [effectsPrepared, world.gatePhase, world.worldReady]);

  if (rendererError) throw rendererError;

  return (
    <div aria-hidden className="world-fade pointer-events-none fixed inset-0 z-0">
      <Canvas
        // Keep the full tier's shadow variants compiled behind the entrance.
        // Toggling shadows only after the door closed caused the first visible
        // home frame to stall while every material built its shadow program.
        shadows={full}
        dpr={atGate || lowDpr ? 1 : full ? [1, 1.5] : [1, 1.75]}
        camera={{ fov: 46, position: [0, 0, 11], near: 0.1, far: 60 }}
        gl={createRenderer}
        onCreated={(state) => {
          if (process.env.NODE_ENV === "development") {
            (window as unknown as Record<string, unknown>).__world = state;
          }
          state.gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            world.degrade();
          });
        }}
      >
        {/* dusk environment (v19): a REAL dusk sky HDRI — local file in
            /public, which the no-runtime-network rule allows (never `preset`/
            default `files`: those fetch a CDN) — composited with the
            hand-built Lightformer accents and baked ONCE. The HDRI's horizon
            gradient is what gives glass and metal structured reflections; the
            old 128px abstract rig alone resolved to featureless blobs (the
            audit's #5 cartoon tell). */}
        <Suspense fallback={null}>
          {/* environmentIntensity 0.55: at full strength the dusk sky's
              magenta band turned the cream walls salmon — the identity color
              law (#A79883 family) outranks the sky */}
          <Environment
            files="/env/qwantani_dusk_2_puresky_1k.hdr"
            frames={1}
            resolution={256}
            environmentIntensity={0.55}
          >
            <Lightformer form="rect" intensity={2.0} color="#E8B47E" scale={[9, 4, 1]} position={[-7, 3, 5]} target={[0, 0, 0]} />
            <Lightformer form="rect" intensity={0.7} color="#AEB9D6" scale={[12, 12, 1]} position={[0, 10, 0]} rotation-x={Math.PI / 2} />
            <Lightformer form="rect" intensity={1.1} color="#C97B4F" scale={[18, 1.8, 1]} position={[0, -1.2, -9]} />
            <Lightformer form="circle" intensity={1.4} color="#FFE9C4" scale={[3, 3, 1]} position={[5, 5, 6]} target={[0, 0, 0]} />
          </Environment>
        </Suspense>
        <Backdrop />
        <FieldScene />
        <Atmosphere />
        <CameraRig />
        <SkyScene />
        {/* Independent boundaries let the critical villa commit as soon as
            its textures resolve; the decorative grounds never hold it back.
            KTX2Support owns the one transcoder pool; TextureFallback retries
            a subtree on the plain sources if the KTX2 path ever fails — one
            scene's fallback never stalls the others. */}
        <KTX2Support>
          <Suspense fallback={null}><TextureFallback><HomeScene /></TextureFallback></Suspense>
          {wide && <Suspense fallback={null}><TextureFallback><GroundsScene /></TextureFallback></Suspense>}
          <GateField />
          <GateMist />
          <GateDoor />
          {roomsOn && (
            <>
              <Suspense fallback={null}>
                <TextureFallback><JourneyScene /></TextureFallback>
              </Suspense>
              <Suspense fallback={null}><MindScene /></Suspense>
              <Suspense fallback={null}><WorkScene /></Suspense>
            </>
          )}
        </KTX2Support>
        {/* N8AO grounds every contact edge; Bloom keeps its raw-HDR threshold
            semantics before ACES; SMAA finishes the antialias:false canvas. */}
        {!full && settled && !lowDpr && (
          // measured only once the arrival has settled, so load-time hitches
          // never talk a capable phone down to 1x for the whole visit
          <PerformanceMonitor onDecline={() => setLowDpr(true)} />
        )}
        {full && (
          <PostEffects
            active={effectsPrepared}
            prepare={world.worldReady && (world.gatePhase === "pending" || deferredPreparation)}
            ambientOcclusion={world.gatePhase !== "diving"}
            onPrepared={() => setEffectsPrepared(true)}
          />
        )}
      </Canvas>
    </div>
  );
}
