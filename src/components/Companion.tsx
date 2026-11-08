"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, useAnimations, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { MotionValue } from "framer-motion";
import { useWorld } from "@/components/world/WorldProvider";

/**
 * The companion's body — the Little Workman (Quaternius Animated Robot, CC0),
 * re-fired into the house's clay and cream at load. Its own small lazy canvas
 * (the Robot.tsx precedent): the world canvas never learns about him, and if
 * he leaves nothing else changes. He waves once per session on arrival, then
 * settles into idle; his head drifts toward the visitor's attention.
 */

const GLB = "/models/companion.glb";
const WAVED = "companion-waved";

// source model is ~464 units tall; stand him ~3 units in his own scene
const SCALE = 3.0 / 464;

export type Gesture = "idle" | "ack" | "thumbs" | "walk" | "dance" | "jump" | "no" | "wave";

/** Drag-to-spin channel, written by the slot's pointer handlers — the
 * world.earthSpin MotionValue pattern (method calls keep the linter honest). */
export type Spin = { v: MotionValue<number>; dragging: MotionValue<number> };

const CLIP: Record<Gesture, string> = {
  idle: "RobotArmature|Robot_Idle",
  ack: "RobotArmature|Robot_Yes",
  thumbs: "RobotArmature|Robot_ThumbsUp",
  walk: "RobotArmature|Robot_Walking",
  dance: "RobotArmature|Robot_Dance",
  jump: "RobotArmature|Robot_Jump",
  no: "RobotArmature|Robot_No",
  wave: "RobotArmature|Robot_Wave",
};

function IntelligenceField({ speaking }: { speaking: boolean }) {
  const outer = useRef<THREE.Mesh>(null);
  const inner = useRef<THREE.Mesh>(null);
  const signal = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (outer.current) outer.current.rotation.z += dt * 0.16;
    if (inner.current) inner.current.rotation.z -= dt * 0.27;
    if (signal.current) signal.current.rotation.y += dt * (speaking ? 1.25 : 0.42);
    if (halo.current) {
      halo.current.rotation.z -= dt * 0.08;
      const material = halo.current.material as THREE.MeshBasicMaterial;
      material.opacity = speaking
        ? 0.3 + Math.sin(t * 8) * 0.08
        : 0.14 + Math.sin(t * 1.7) * 0.035;
    }
  });

  return (
    <group>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.35, 72]} />
        <meshBasicMaterial color="#10211f" transparent opacity={0.17} depthWrite={false} />
      </mesh>
      <mesh ref={outer} position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.2, 0.012, 8, 112]} />
        <meshBasicMaterial color="#73e7d5" transparent opacity={0.5} toneMapped={false} />
      </mesh>
      <mesh ref={inner} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.84, 0.009, 8, 96]} />
        <meshBasicMaterial color="#efad6f" transparent opacity={0.37} toneMapped={false} />
      </mesh>
      <group ref={signal}>
        <mesh position={[1.2, 0.05, 0]}>
          <sphereGeometry args={[0.035, 14, 14]} />
          <meshBasicMaterial color="#a3fff0" toneMapped={false} />
        </mesh>
      </group>
      <mesh ref={halo} position={[0, 2.45, -0.38]}>
        <torusGeometry args={[0.48, 0.008, 8, 88]} />
        <meshBasicMaterial color="#73e7d5" transparent opacity={0.16} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Buddy({
  gesture,
  speaking,
  spin,
  onTooSlow,
}: {
  gesture: Gesture;
  speaking: boolean;
  spin: Spin;
  onTooSlow: () => void;
}) {
  const world = useWorld();
  const group = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF(GLB);
  const { actions, mixer } = useAnimations(animations, group);
  const current = useRef<THREE.AnimationAction | null>(null);

  // Re-fire the friendly base model as a premium physical AI object: oxidized
  // copper shell, satin titanium, black sensor glass, and a cool intelligence signal.
  useMemo(() => {
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of list) {
        const mat = m as THREE.MeshStandardMaterial;
        // the FBX conversion bakes the original diffuse into emissive — kill
        // it first or no repaint can land
        mat.emissive?.set("#000000");
        mat.emissiveIntensity = 1;
        if (m.name === "Main") {
          mat.color?.set("#A9573E");
          mat.roughness = 0.29;
          mat.metalness = 0.48;
        }
        if (m.name === "Grey") {
          mat.color?.set("#D9D5CA");
          mat.roughness = 0.21;
          mat.metalness = 0.62;
        }
        if (m.name === "Black") {
          // The source shares this material across the sensor mask and eyes.
          mat.color?.set("#050A0B");
          mat.emissive?.set("#69DDCF");
          mat.emissiveIntensity = 0.62;
          mat.roughness = 0.16;
          mat.metalness = 0.72;
        }
        mat.envMapIntensity = 1.15;
        mat.needsUpdate = true;
      }
    });
  }, [scene]);

  // arrival: wave once per session, then idle for good
  useEffect(() => {
    const idle = actions["RobotArmature|Robot_Idle"];
    const wave = actions["RobotArmature|Robot_Wave"];
    if (!idle) return;
    idle.play();
    let waved = true;
    try {
      waved = !!sessionStorage.getItem(WAVED);
    } catch {}
    current.current = idle;
    if (!waved && wave) {
      try {
        sessionStorage.setItem(WAVED, "1");
      } catch {}
      idle.setEffectiveWeight(0);
      wave.reset().setLoop(THREE.LoopOnce, 1).play();
      current.current = wave;
      // hand the last half-second of the wave to idle — no snap at clip end
      const id = window.setTimeout(
        () => {
          idle.setEffectiveWeight(1);
          idle.crossFadeFrom(wave, 0.5, false);
          current.current = idle;
        },
        Math.max(0, (wave.getClip().duration - 0.45) * 1000),
      );
      return () => window.clearTimeout(id);
    }
  }, [actions, mixer]);

  // travel gestures — crossfade whatever plays now into the asked-for clip
  useEffect(() => {
    const next = actions[CLIP[gesture]];
    if (!next || next === current.current) return;
    next.reset();
    // everything except the two standing loops plays once
    if (gesture !== "idle" && gesture !== "walk") next.setLoop(THREE.LoopOnce, 1);
    else next.setLoop(THREE.LoopRepeat, Infinity);
    next.setEffectiveWeight(1).play();
    if (current.current) next.crossFadeFrom(current.current, 0.35, false);
    current.current = next;
  }, [gesture, actions]);

  // the mouth — a banked ember on the site's breath; Phase 3's speech will
  // drive this same intensity (mesh_4 = the mouth band, probe-verified)
  const mouth = useRef<THREE.MeshStandardMaterial | null>(null);
  useEffect(() => {
    const m = scene.getObjectByName("mesh_4") as THREE.Mesh | null;
    if (!m) return;
    const src = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
    const ember = src.clone();
    ember.color.set("#1A120C");
    ember.emissive.set("#E9C27E");
    ember.emissiveIntensity = 0.2;
    m.material = ember;
    mouth.current = ember;
  }, [scene]);

  // head drifts toward attention; the whole page's frame time is his budget
  const head = useRef<THREE.Object3D | null>(null);
  const ema = useRef(16);
  const slowFor = useRef(0);
  const age = useRef(0);
  useEffect(() => {
    head.current = scene.getObjectByName("Head") ?? null;
  }, [scene]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (mouth.current) {
      // speaking = a quick warm flutter; at rest, the banked-ember breath
      mouth.current.emissiveIntensity = speaking
        ? 0.5 + 0.28 * (0.5 + 0.5 * Math.sin(t * 13))
        : 0.14 + 0.1 * (0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 6));
    }
    const g = group.current;
    if (g) {
      // drag-to-spin rides on top of his base facing; released, he swings home
      const dragging = spin.dragging.get() > 0;
      const sv = spin.v.get();
      if (!dragging) spin.v.set(sv + (0 - sv) * (1 - Math.exp(-1.8 * dt)));
      // walking, he turns into the journey; standing, he faces the room
      const yaw = (gesture === "walk" ? -0.6 : 0.3) + spin.v.get();
      g.rotation.y += (yaw - g.rotation.y) * (1 - Math.exp(-(dragging ? 12 : 4) * dt));
    }
    age.current += dt;
    ema.current = ema.current * 0.95 + dt * 1000 * 0.05;
    // softened for the v7 house scene (2026-07-16): 8s grace clears the boot
    // choreography's heavy seconds, 30ms EMA (~33fps floor) sustained 3s —
    // a momentary dip must not evict him for the whole session
    if (age.current > 8) {
      slowFor.current = ema.current > 30 ? slowFor.current + dt : 0;
      if (slowFor.current > 3) {
        onTooSlow();
        slowFor.current = Number.NEGATIVE_INFINITY;
      }
    }
    const h = head.current;
    if (h) {
      const k = 1 - Math.exp(-3 * dt);
      h.rotation.y += (world.pointer.x.get() * 0.3 - h.rotation.y) * k * 0.9;
      h.rotation.x += (-world.pointer.y.get() * 0.12 - h.rotation.x) * k * 0.5;
    }
  });

  return (
    // a slight turn toward the welcome — he stands at the right, facing the room
    <group ref={group} scale={SCALE} rotation={[0, 0.3, 0]}>
      <primitive object={scene} />
    </group>
  );
}

export function Companion({
  gesture,
  speaking,
  spin,
  onTooSlow,
}: {
  gesture: Gesture;
  speaking: boolean;
  spin: Spin;
  onTooSlow: () => void;
}) {
  const world = useWorld();
  return (
    <Canvas
      // no 3D pointer events here — the poke/drag button BEHIND the canvas
      // owns input; R3F's default pointer-events:auto made the body unpokeable
      style={{ pointerEvents: "none" }}
      shadows
      dpr={world.tier === "full" ? [1, 1.5] : 1}
      camera={{ fov: 30, position: [0, 1.75, 6.9], near: 0.1, far: 30 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={(s) => s.camera.lookAt(0, 1.55, 0)}
    >
      <hemisphereLight args={["#F6EADB", "#101719", 0.88]} />
      <ambientLight intensity={0.22} color="#F3EDE1" />
      <directionalLight
        castShadow
        position={[2.8, 4.5, 3.4]}
        intensity={1.65}
        color="#FFE2BD"
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
        shadow-bias={-0.00035}
      />
      <directionalLight position={[-3.2, 2.8, -2]} intensity={0.82} color="#85B9C4" />
      <pointLight position={[-1.25, 1.75, 1.4]} intensity={0.72} color="#64E2D1" distance={4.8} />
      <pointLight position={[0.8, 0.48, 2.1]} intensity={0.5} color="#F0B06C" distance={5.5} />
      {/* useGLTF suspends — the repo pattern is an explicit boundary (JourneyScene) */}
      <Suspense fallback={null}>
        <IntelligenceField speaking={speaking} />
        <Buddy gesture={gesture} speaking={speaking} spin={spin} onTooSlow={onTooSlow} />
        <ContactShadows
          position={[0, -0.015, 0]}
          opacity={0.44}
          scale={3.5}
          blur={2.3}
          far={2.8}
          resolution={256}
          color="#050706"
        />
      </Suspense>
    </Canvas>
  );
}

useGLTF.preload(GLB);
