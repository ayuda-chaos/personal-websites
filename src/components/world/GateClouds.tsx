"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useWorld } from "./WorldProvider";
import { CAMERA_Z, mulberry32 } from "./constants";

/**
 * The entrance, after omswami.com: warm painted cloud billows covering the
 * viewport, framing a dark center aperture that holds the gate's words.
 * On Enter they part radially and the site lies beneath. Instanced soft
 * sprites (not gl_Points — drivers clamp point size).
 */

const COUNT = 220;
// warm painted palette — rust up top, gold below, cream sparingly
const PALETTE = ["#D9955C", "#B4543A", "#E9C27E", "#8A5A3B", "#C97B4F", "#F3EDE1"];

export function cloudTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,0.95)");
  g.addColorStop(0.55, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

type Puff = {
  x: number;
  y: number;
  z: number;
  scale: number;
  phase: number;
  speed: number;
  dirX: number;
  dirY: number;
  fly: number;
};

export function GateClouds() {
  const world = useWorld();
  const mesh = useRef<THREE.InstancedMesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const texture = useMemo(() => cloudTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);

  // distribute in frustum (NDC) space so the billows hug the viewport edges
  // at every aspect ratio, leaving a clear dark aperture for the words
  const viewport = useThree((s) => s.viewport);
  const puffs = useMemo<Puff[]>(() => {
    const rand = mulberry32(432);
    const list: Puff[] = [];
    while (list.length < COUNT) {
      // a ring of billows around a clear dark aperture (the reference's frame)
      const ang = rand() * Math.PI * 2;
      const rad = 0.72 + rand() * 0.78;
      const nx = Math.cos(ang) * rad * 1.18;
      const ny = Math.sin(ang) * rad * 0.98;
      const z = 2 + rand() * 4;
      // viewport is measured at z=0 (camera dist CAMERA_Z); scale to this depth
      const k = (CAMERA_Z - z) / CAMERA_Z;
      const halfH = (viewport.height / 2) * k;
      const halfW = (viewport.width / 2) * k;
      // inner puffs stay small (soft fingers poking in); outer ones billow big
      const grow = THREE.MathUtils.clamp((rad - 0.7) / 0.6, 0, 1);
      const edge = Math.max(Math.abs(nx), Math.abs(ny));
      const d = Math.hypot(nx, ny) || 1;
      list.push({
        x: nx * halfW,
        y: ny * halfH,
        z,
        scale: halfH * (0.22 + rand() * 0.25 + grow * (0.55 + rand() * 0.35) + edge * 0.2),
        phase: rand() * Math.PI * 2,
        speed: 0.2 + rand() * 0.3,
        dirX: nx / d,
        dirY: ny / d,
        fly: 5 + rand() * 5,
      });
    }
    // painter's order: far (small z) first — one draw call, stable layering
    return list.sort((a, b) => a.z - b.z);
  }, [viewport.width, viewport.height]);

  const colors = useMemo(() => {
    const rand = mulberry32(87);
    const arr = new Float32Array(COUNT * 3);
    const a = new THREE.Color();
    const b = new THREE.Color();
    for (let i = 0; i < COUNT; i++) {
      const p = puffs[i];
      a.set(PALETTE[Math.floor(rand() * 4)]); // warm body
      b.set(rand() < 0.12 ? PALETTE[5] : PALETTE[Math.floor(rand() * 5)]);
      a.lerp(b, rand() * 0.5);
      // reference grading: rust-dark toward the top, gold toward the bottom,
      // and scattered deep-shadow puffs that give the billows their form
      const vertical = THREE.MathUtils.clamp(p.y / 6 + 0.5, 0, 1); // 0 bottom → 1 top
      a.lerp(b.set("#7A3B26"), vertical * 0.5);
      a.lerp(b.set("#E9C27E"), (1 - vertical) * 0.22);
      if (rand() < 0.28) a.lerp(b.set("#4A2415"), 0.45 + rand() * 0.3);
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

  useFrame((state) => {
    const m = mesh.current;
    if (!m) return;
    const t = state.clock.elapsedTime;
    const dive = world.dive.get();
    for (let i = 0; i < COUNT; i++) {
      const p = puffs[i];
      // slow billow + radial parting on Enter
      const bx = Math.sin(t * p.speed + p.phase) * 0.22;
      const by = Math.cos(t * p.speed * 0.8 + p.phase * 1.7) * 0.16;
      dummy.position.set(
        p.x + bx + p.dirX * dive * p.fly,
        p.y + by + p.dirY * dive * p.fly,
        p.z + dive * 1.5,
      );
      const s = p.scale * (1 + Math.sin(t * p.speed * 0.6 + p.phase) * 0.04 + dive * 0.5);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    if (mat.current) {
      // hold cover while parting begins, then dissolve
      mat.current.opacity = 1 - THREE.MathUtils.smoothstep(dive, 0.45, 1);
    }
  });

  if (world.gatePhase === "open") return null;

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false} renderOrder={10}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        ref={mat}
        map={texture}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </instancedMesh>
  );
}
