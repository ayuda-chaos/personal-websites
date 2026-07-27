"use client";

import { Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { EffectComposer, Bloom, N8AO, SMAA, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { Atmosphere } from "./Atmosphere";
import { Backdrop } from "./Backdrop";
import { CAMERA_Z } from "./constants";
import { GateField } from "./GateField";
import { GateDoor } from "./GateDoor";
import { FieldScene } from "./scenes/FieldScene";
import { GroundsScene } from "./scenes/GroundsScene";
import { HomeScene } from "./scenes/HomeScene";
import { JourneyScene } from "./scenes/JourneyScene";
import { MindScene } from "./scenes/MindScene";
import { SkyScene } from "./scenes/SkyScene";
import { useWorld } from "./WorldProvider";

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
    // within the dive itself: 0 at dive 0, peak ~675ms, 0 again at dive 1, so
    // the reset is a no-op and there is no discontinuity to see. The exponent
    // places the closest point where the veil actually clears — raising it
    // pushes the peak later, lowering it earlier.
    const push = Math.sin(Math.pow(THREE.MathUtils.clamp(world.dive.get(), 0, 1), 4.6) * Math.PI);
    cam.position.z = THREE.MathUtils.damp(cam.position.z, CAMERA_Z - push * 1.4, 3, dt);
    cam.lookAt(0, 0, 0);
  });
  return null;
}

export default function WorldCanvas() {
  const world = useWorld();
  const full = world.tier === "full";

  return (
    <div aria-hidden className="world-fade pointer-events-none fixed inset-0 z-0">
      <Canvas
        shadows={full}
        dpr={full ? [1, 1.5] : 1}
        camera={{ fov: 46, position: [0, 0, 11], near: 0.1, far: 60 }}
        gl={{ antialias: false, powerPreference: "high-performance" }}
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
        <Suspense fallback={null}>
          <GroundsScene />
          <HomeScene />
        </Suspense>
        <GateField />
        <GateDoor />
        <Suspense fallback={null}>
          <JourneyScene />
        </Suspense>
        <MindScene />
        {full && (
          <EffectComposer>
            {/* N8AO grounds every contact edge; Bloom keeps its raw-HDR
                threshold semantics BEFORE ToneMapping; ACES restores filmic
                highlight rolloff (the composer otherwise disables the
                renderer's tone mapping — the raw-clip speckle bug); SMAA
                because the canvas runs antialias:false. */}
            <N8AO halfRes aoRadius={1.4} intensity={2.1} distanceFalloff={0.7} color="#0d0a08" />
            <Bloom intensity={0.55} luminanceThreshold={0.8} luminanceSmoothing={0.3} mipmapBlur />
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            <SMAA />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
