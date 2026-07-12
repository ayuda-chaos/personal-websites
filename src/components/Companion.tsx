"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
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

  // re-fire: clay body, cream trim, warm near-black with a hearth-gold ember
  useMemo(() => {
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = mesh.receiveShadow = false;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of list) {
        const mat = m as THREE.MeshStandardMaterial;
        // the FBX conversion bakes the original diffuse into emissive — kill
        // it first or no repaint can land
        mat.emissive?.set("#000000");
        mat.emissiveIntensity = 1;
        if (m.name === "Main") mat.color?.set("#B06A42");
        if (m.name === "Grey") mat.color?.set("#DDD2BC");
        if (m.name === "Black") {
          // eye discs + brows share this — ember eyes, hearth-lit brow edges
          mat.color?.set("#171310");
          mat.emissive?.set("#E9C27E");
          mat.emissiveIntensity = 0.4;
        }
        if (mat.roughness !== undefined) mat.roughness = 0.72;
        if (mat.metalness !== undefined) mat.metalness = 0.04;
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
    if (age.current > 5) {
      slowFor.current = ema.current > 24 ? slowFor.current + dt : 0;
      if (slowFor.current > 2) onTooSlow();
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
      dpr={world.tier === "full" ? [1, 1.5] : 1}
      camera={{ fov: 32, position: [0, 1.8, 7.4], near: 0.1, far: 30 }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      onCreated={(s) => s.camera.lookAt(0, 1.55, 0)}
    >
      <ambientLight intensity={0.42} color="#F3EDE1" />
      <directionalLight position={[2.5, 4, 3]} intensity={1.0} color="#E8C9A8" />
      {/* the hearth's glow, licking him from below */}
      <pointLight position={[0, 0.35, 2.1]} intensity={0.55} color="#E9C27E" distance={6} />
      {/* useGLTF suspends — the repo pattern is an explicit boundary (JourneyScene) */}
      <Suspense fallback={null}>
        <Buddy gesture={gesture} speaking={speaking} spin={spin} onTooSlow={onTooSlow} />
      </Suspense>
    </Canvas>
  );
}

useGLTF.preload(GLB);
