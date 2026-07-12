"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useWorld } from "../WorldProvider";
import { CAMERA_Z, mulberry32 } from "../constants";
import { cloudTexture } from "../GateClouds";

/**
 * The hearth, reborn from the entrance: a few of the gate's warm billows
 * settle at the hero's horizon — a low bank along the bottom, a rise behind
 * the collage, a far wisp top-left. They breathe in after the gate parts and
 * dissolve before About. Hand-placed, few and large — this is a cloud bank,
 * not a particle field (dust stays banished).
 */

// [x, y, size, brightness] in NDC-ish space (±1 = viewport edge)
const SPOTS: [number, number, number, number][] = [
  // low bank along the bottom — the horizon the welcome rests on
  [-1.2, -1.05, 1.05, 0.55],
  [-0.95, -1.02, 1.1, 0.62],
  [-0.7, -1.15, 1.2, 0.66],
  [-0.45, -0.98, 0.75, 0.4],
  [-0.25, -1.08, 0.95, 0.5],
  [0.0, -1.02, 0.95, 0.58],
  [0.2, -1.15, 1.25, 0.62],
  [0.45, -1.08, 1.1, 0.6],
  [0.62, -1.0, 1.0, 0.75],
  [0.9, -0.8, 0.9, 0.6],
  [1.1, -1.08, 1.3, 0.7],
  [1.25, -0.85, 1.0, 0.62],
  // rising up the right edge, behind the collage card — centers just past the
  // card's right edge (~0.7 NDC) so the shoulder actually peeks into frame;
  // at |x| ≥ 1.16 these never entered the viewport (verified 2026-07-11)
  [1.0, -0.42, 0.95, 0.75],
  [1.06, 0.1, 0.8, 0.6],
  [0.97, 0.55, 0.62, 0.42],
  // far wisps, top-left corner
  [-1.02, 0.74, 0.6, 0.34],
  [-0.82, 0.95, 0.72, 0.36],
  // deep bottom-left corner
  [-1.12, -0.6, 0.85, 0.45],
];
const COUNT = SPOTS.length;
// gate palette minus cream — nothing here should catch the bloom
const PALETTE = ["#D9955C", "#B4543A", "#E9C27E", "#8A5A3B", "#C97B4F"];

type Puff = { x: number; y: number; z: number; scale: number; phase: number; speed: number };

const smooth = (v: number, a: number, b: number) => {
  const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function HeroClouds() {
  const world = useWorld();
  const mesh = useRef<THREE.InstancedMesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const group = useRef<THREE.Group>(null);
  const op = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const texture = useMemo(() => cloudTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);

  const viewport = useThree((s) => s.viewport);
  const puffs = useMemo<Puff[]>(() => {
    const rand = mulberry32(77);
    const list = SPOTS.map(([nx, ny, size]) => {
      const z = 1.5 + rand() * 3;
      const k = (CAMERA_Z - z) / CAMERA_Z;
      const halfH = (viewport.height / 2) * k;
      const halfW = (viewport.width / 2) * k;
      return {
        x: (nx + (rand() - 0.5) * 0.08) * halfW,
        y: (ny + (rand() - 0.5) * 0.08) * halfH,
        z,
        scale: halfH * size * 0.74,
        phase: rand() * Math.PI * 2,
        speed: 0.12 + rand() * 0.16,
      };
    });
    return list.sort((a, b) => a.z - b.z);
  }, [viewport.width, viewport.height]);

  const colors = useMemo(() => {
    const rand = mulberry32(31);
    const arr = new Float32Array(COUNT * 3);
    const a = new THREE.Color();
    const b = new THREE.Color();
    for (let i = 0; i < COUNT; i++) {
      const p = puffs[i];
      a.set(PALETTE[Math.floor(rand() * PALETTE.length)]);
      a.lerp(b.set(PALETTE[Math.floor(rand() * PALETTE.length)]), rand() * 0.5);
      // the gate's grading: rust shadows above, gold warmth below
      const vertical = THREE.MathUtils.clamp(p.y / 6 + 0.5, 0, 1);
      a.lerp(b.set("#7A3B26"), vertical * 0.45);
      a.lerp(b.set("#E9C27E"), (1 - vertical) * 0.25);
      // resting ambience, a shade under the entrance; per-spot brightness baked in
      a.multiplyScalar(0.92 * (0.6 + SPOTS[i][3] * 0.5));
      arr[i * 3] = a.r;
      arr[i * 3 + 1] = a.g;
      arr[i * 3 + 2] = a.b;
    }
    return arr;
  }, [puffs]);

  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    m.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
    m.instanceColor.needsUpdate = true;
  }, [colors]);

  useFrame((state, d) => {
    const m = mesh.current;
    const g = group.current;
    if (!m || !g) return;
    const heroP = world.progress.hero.get();
    // the bank breathes in once the gate is open, dissolves as the room ends.
    // heroP > 0.05 = the hero is actually on stage — unmounted rooms report 0
    // (hub-and-spoke), and the hearth must not leak into the other rooms
    const target =
      world.gatePhase === "open" && heroP > 0.05
        ? 0.85 * (1 - smooth(heroP, 0.58, 0.82))
        : 0;
    // breathe in slow, leave fast — the hub router swaps rooms in ~0.4s and a
    // slow fade-out ghosts the hearth into the next room's corners
    op.current = THREE.MathUtils.damp(op.current, target, target < op.current ? 3 : 0.8, d);
    const on = op.current > 0.01;
    g.visible = on;
    if (!on) return;

    // the whole bank leans a touch toward attention (CameraRig adds the rest)
    g.position.x = THREE.MathUtils.damp(g.position.x, world.pointer.x.get() * 0.3, 2, d);

    const t = state.clock.elapsedTime;
    for (let i = 0; i < COUNT; i++) {
      const p = puffs[i];
      dummy.position.set(
        p.x + Math.sin(t * p.speed + p.phase) * 0.16,
        p.y + Math.cos(t * p.speed * 0.8 + p.phase * 1.7) * 0.1,
        p.z,
      );
      dummy.scale.setScalar(p.scale * (1 + Math.sin(t * p.speed * 0.6 + p.phase) * 0.035));
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    if (mat.current) mat.current.opacity = op.current;
  });

  return (
    <group ref={group} visible={false}>
      <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={texture} ref={mat} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
