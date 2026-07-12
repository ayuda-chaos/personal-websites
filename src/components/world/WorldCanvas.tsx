"use client";

import { Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import * as THREE from "three";
import { Atmosphere } from "./Atmosphere";
import { Backdrop } from "./Backdrop";
import { GateClouds } from "./GateClouds";
import { HeroClouds } from "./scenes/HeroClouds";
import { JourneyScene } from "./scenes/JourneyScene";
import { MindScene } from "./scenes/MindScene";
import { useWorld } from "./WorldProvider";

/** Subtle pointer parallax — the world leans toward your attention. */
function CameraRig() {
  const world = useWorld();
  useFrame((state, dt) => {
    const cam = state.camera;
    cam.position.x = THREE.MathUtils.damp(cam.position.x, world.pointer.x.get() * 0.6, 2, dt);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, world.pointer.y.get() * 0.35, 2, dt);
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
        <Backdrop />
        <Atmosphere />
        <CameraRig />
        <HeroClouds />
        <GateClouds />
        <Suspense fallback={null}>
          <JourneyScene />
        </Suspense>
        <MindScene />
        {full && (
          <EffectComposer>
            {/* high threshold: only the designated brights (×2.5 colors) and
                dense attention-clusters glow — the page itself stays crisp */}
            <Bloom intensity={0.55} luminanceThreshold={0.8} luminanceSmoothing={0.3} mipmapBlur />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
