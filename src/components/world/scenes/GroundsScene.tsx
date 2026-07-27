"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useWorld } from "../WorldProvider";
import { CAMERA_Z, mulberry32 } from "../constants";
import { effNight } from "../sunScrub";
import { collectParts, scaleUV, type PartsBag } from "./houseGeometry";
import { WIND } from "./HomeScene";
import { glowTexture } from "./SkyScene";
import { useWeather } from "@/lib/useWeather";

/**
 * The grounds (v9 → v10 realism → 2026-07-25 v19b THE NIGHT GARDEN): the
 * estate's landscaping, left of the identity block. Rebuilt on the research
 * verdict that at dusk LIGHTING DESIGN BEATS GEOMETRY — warm pools with
 * darkness between them, one uplit specimen tree, instances on every material
 * seam. A flagstone terrace with broken edges over a gravel bed, wind-swayed
 * instanced grass, a card-built canopy with bent normals, corten that is
 * actually corten, THE VISITOR'S GARDEN (one petal flower per visit —
 * localStorage["house-memory"].n, never padded), moths circling the bollard
 * pools, and THE REFLECTING POOL: still dark water that mirrors warm streaks
 * of the estate's light at night (env + normal-scroll + streak cheat — never
 * a reflector pass). Hidden below 768px.
 */

const LEAF_COUNT = 6;
const FLY_COUNT = 6;
const MOTH_COUNT = 9; // 3 per bollard
const FLY_SKIES = new Set(["Clear", "Clouds", "Fog"]);
const MAX_FLOWERS = 14;
const PLATFORM_TOP = 0.1;
// flagstones ride a gravel bed on the platform — this is the walking surface
const GROUND = PLATFORM_TOP + 0.048;
const TREE_X = 2.12;
const TREE_Z = 0.35;
// the reflecting pool's rect (grass/clutter/stones must stay out of it)
const POOL = { x: -0.45, z: 1.62, w: 1.15, d: 0.5 };

// warm bloom palette (channels ≲0.75 — the bollards are the only brights)
const BLOOM_PALETTE = ["#C77857", "#E9C27E", "#B4543A", "#D9955C", "#A8683F"];

// one flower per visit, read once per page load (HomeScene's lastRoom pattern)
let cachedVisits: number | undefined;
function visitCount(): number {
  if (cachedVisits === undefined) {
    try {
      const raw = localStorage.getItem("house-memory");
      const n = raw ? Number((JSON.parse(raw) as { n?: number }).n) : 0;
      cachedVisits = Number.isFinite(n) && n > 0 ? n : 1;
    } catch {
      cachedVisits = 1;
    }
  }
  return cachedVisits;
}

/** Dappled foliage — procedural canvas (no CC0 hedge tile exists; researched).
 *  Doubles as its own bump map (luminance). */
function foliageTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#242D19";
  ctx.fillRect(0, 0, size, size);
  const rand = mulberry32(97);
  const greens = ["#39461F", "#46552B", "#2E3A1C", "#52602F"];
  for (let i = 0; i < 900; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.5 + rand() * 3.2;
    if (rand() > 0.5) {
      ctx.fillStyle = "#1C2412";
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.ellipse(x + 0.8, y + 1.1, r, r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = greens[Math.floor(rand() * greens.length)];
    ctx.globalAlpha = 0.5 + rand() * 0.5;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.6, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 3.5); // fine leaves at crop — v11 realism nudge
  t.anisotropy = 4;
  return t;
}

/** Bark — dark vertical streak noise; map + bump (the foliageTexture pattern).
 *  The trunk wore milled PLANKS before — the audit called it. */
function barkTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#231A12";
  ctx.fillRect(0, 0, size, size);
  const rand = mulberry32(131);
  const tones = ["#2E2318", "#3A2C1D", "#1C140D", "#453523", "#2A1F14"];
  for (let i = 0; i < 260; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 3;
    const h = 14 + rand() * 46;
    ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
    ctx.globalAlpha = 0.35 + rand() * 0.5;
    ctx.fillRect(x, y, w, h);
  }
  // a few horizontal cracks
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = "#150F09";
    ctx.globalAlpha = 0.5;
    ctx.fillRect(rand() * size, rand() * size, 6 + rand() * 16, 1 + rand() * 1.6);
  }
  ctx.globalAlpha = 1;
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2.2, 1.4);
  t.anisotropy = 4;
  return t;
}

/** Leaf-cluster card — alpha-TESTED clumps for the canopy (never blended:
 *  sorted transparency poisons N8AO's depth). */
function leafClusterTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  const rand = mulberry32(53);
  const greens = ["#3F4E24", "#4C5C2E", "#33401F", "#5A6A36", "#46552B"];
  for (let i = 0; i < 90; i++) {
    // cluster leaves toward the card center so the alpha edge stays ragged
    const a = rand() * Math.PI * 2;
    const rr = Math.pow(rand(), 0.6) * size * 0.42;
    const x = size / 2 + Math.cos(a) * rr;
    const y = size / 2 + Math.sin(a) * rr;
    const r = 4 + rand() * 8;
    ctx.fillStyle = greens[Math.floor(rand() * greens.length)];
    ctx.globalAlpha = 0.85 + rand() * 0.15;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A single petal rosette — the visitor's flowers stop being lollipops.
 *  Drawn near-white; instanceColor carries each bloom's warmth. */
function petalTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  const c = size / 2;
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2;
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(a);
    ctx.fillStyle = "rgba(255,244,228,0.96)";
    ctx.beginPath();
    ctx.ellipse(0, -c * 0.52, c * 0.3, c * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "rgba(255,210,140,1)";
  ctx.beginPath();
  ctx.arc(c, c, c * 0.18, 0, Math.PI * 2);
  ctx.fill();
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** One leaf silhouette for the drifting leaves (they were square confetti). */
function leafTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "rgba(120,130,70,0.95)";
  ctx.beginPath();
  ctx.ellipse(size / 2, size / 2, size * 0.2, size * 0.42, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(70,78,40,0.9)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(size * 0.38, size * 0.85);
  ctx.lineTo(size * 0.62, size * 0.15);
  ctx.stroke();
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Soft pseudo-normal map for the pool — slight blue-channel-dominant blobs;
 *  at normalScale ~0.1 the crudeness disappears and only the wobble stays. */
function waterNormalTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "rgb(128,128,255)";
  ctx.fillRect(0, 0, size, size);
  const rand = mulberry32(211);
  for (let i = 0; i < 60; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 18;
    const dx = Math.floor((rand() - 0.5) * 26);
    const dy = Math.floor((rand() - 0.5) * 26);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${128 + dx},${128 + dy},255,0.5)`);
    g.addColorStop(1, "rgba(128,128,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2.5, 1.2);
  return t;
}

// organic silhouette without seam cracks: displacement keyed to POSITION (a
// seam-duplicated vertex hashes identically, so the surface stays closed)
function jitter(g: THREE.BufferGeometry, amp: number, seed: number) {
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const h = Math.sin(v.x * 127.1 + v.y * 311.7 + v.z * 74.7 + seed) * 43758.5453;
    const f = h - Math.floor(h);
    v.multiplyScalar(1 + (f - 0.5) * amp);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

type GKey = "stone" | "trunk" | "hedge" | "bronze" | "corten" | "soil";

// bollard glow anchors [x, glowY, z] (bodies derive from x/z)
const LIGHTS: [number, number, number][] = [
  [0.6, GROUND + 0.33, 1.0],
  [1.6, GROUND + 0.33, 1.4],
  [2.5, GROUND + 0.33, 1.55],
];

// field flagstones [x, z, w, d, rot] — irregular sizes, slight rotations,
// perimeter stones nosing past the platform edge so the outline is BROKEN
// (the research verdict: the CG tell is ruler-straight boundaries)
const FLAGS: [number, number, number, number, number][] = [
  [-0.62, -0.02, 1.0, 0.72, 0.03],
  [0.42, -0.16, 0.86, 0.58, -0.04],
  [1.38, -0.2, 0.92, 0.62, 0.02],
  [2.28, -0.02, 0.78, 0.76, -0.03],
  [-0.78, 0.68, 0.68, 0.58, 0.05],
  [2.34, 0.72, 0.72, 0.86, 0.04],
  [1.05, 0.32, 0.82, 0.56, -0.05],
  [0.16, 0.3, 0.66, 0.5, 0.02],
  [1.92, 2.0, 0.68, 0.48, -0.02],
  [2.58, 1.48, 0.56, 0.52, 0.05],
  [-0.92, 2.08, 0.52, 0.46, -0.04],
  [0.52, 2.04, 0.72, 0.48, 0.03],
];
// the walking path toward the villa — the old pavers, now proud path stones
const PATH: [number, number, number, number][] = [
  [0.35, 0.85, 0.15, 1],
  [0.85, 1.1, -0.1, 0.94],
  [1.35, 1.3, 0.2, 0.88],
  [1.85, 1.45, -0.12, 0.8],
  [2.3, 1.55, 0.1, 0.72],
];
// canopy shells: [r, x, y, z] — cards scatter on these, the core fills them
const CROWN: [number, number, number, number][] = [
  [0.54, TREE_X + 0.04, GROUND + 1.72, TREE_Z],
  [0.42, TREE_X - 0.27, GROUND + 1.52, TREE_Z + 0.03],
  [0.4, TREE_X + 0.3, GROUND + 1.5, TREE_Z - 0.03],
  [0.31, TREE_X + 0.02, GROUND + 1.34, TREE_Z - 0.23],
];
const CROWN_CENTER = new THREE.Vector3(TREE_X + 0.02, GROUND + 1.55, TREE_Z);

function buildGrounds(): Record<GKey | "canopyCore", THREE.BufferGeometry> {
  const parts: PartsBag<GKey> = { stone: [], trunk: [], hedge: [], bronze: [], corten: [], soil: [] };
  const push = (key: GKey, g: THREE.BufferGeometry) => parts[key].push(g);

  // the terrace platform + v14 plinth/footing (the edge that was CUT, not hung)
  const platform = new RoundedBoxGeometry(3.7, 0.16, 2.7, 2, 0.03);
  scaleUV(platform, 1.9);
  platform.translate(0.8, 0.02, 0.9);
  push("stone", platform);
  const plinth = new RoundedBoxGeometry(3.42, 0.34, 2.44, 2, 0.02);
  scaleUV(plinth, 1.7);
  plinth.translate(0.8, -0.19, 0.9);
  push("stone", plinth);
  const footing = new THREE.BoxGeometry(3.0, 0.3, 2.1);
  scaleUV(footing, 1.4);
  footing.translate(0.8, -0.46, 0.9);
  push("soil", footing);

  // v19b: a dark gravel bed over the platform — flagstone joints read as
  // gravel, not as more of the same slab
  const gravel = new THREE.BoxGeometry(3.62, 0.014, 2.62);
  scaleUV(gravel, 2.2);
  gravel.translate(0.8, PLATFORM_TOP + 0.007, 0.9);
  push("soil", gravel);

  // field flagstones (2-4cm steps between them; N8AO grounds every joint)
  const rand = mulberry32(17);
  for (const [x, z, w, d, rot] of FLAGS) {
    const h = 0.03 + rand() * 0.012;
    const g = new THREE.BoxGeometry(w, h, d);
    scaleUV(g, Math.max(w, d) * 0.9);
    g.rotateY(rot);
    g.translate(x, PLATFORM_TOP + 0.014 + h / 2, z);
    push("stone", g);
  }
  // path stones sit ~8mm proud of the field
  for (const [x, z, rot, s] of PATH) {
    const g = new THREE.BoxGeometry(0.44 * s, 0.05, 0.32 * s);
    scaleUV(g, 0.44 * s);
    g.rotateY(rot);
    g.translate(x, PLATFORM_TOP + 0.014 + 0.025 + 0.008, z);
    push("stone", g);
  }
  // coping course along the terrace's front lip
  const lip = new RoundedBoxGeometry(3.5, 0.1, 0.1, 2, 0.02);
  scaleUV(lip, 1.6);
  lip.translate(0.8, GROUND - 0.02, 2.24);
  push("stone", lip);

  // ── the reflecting pool basin (water + streaks are live meshes) ──────
  // dark basin walls sunk into the gravel; coping strips flush with the field
  const basin = new THREE.BoxGeometry(POOL.w + 0.1, 0.1, POOL.d + 0.1);
  basin.translate(POOL.x, PLATFORM_TOP + 0.06, POOL.z);
  push("soil", basin);
  const copeX = POOL.w / 2 + 0.09;
  const copeZ = POOL.d / 2 + 0.09;
  for (const [cx, cz, cw, cd] of [
    [POOL.x, POOL.z - copeZ, POOL.w + 0.26, 0.08],
    [POOL.x, POOL.z + copeZ, POOL.w + 0.26, 0.08],
    [POOL.x - copeX, POOL.z, 0.08, POOL.d + 0.1],
    [POOL.x + copeX, POOL.z, 0.08, POOL.d + 0.1],
  ] as const) {
    const g = new THREE.BoxGeometry(cw, 0.034, cd);
    scaleUV(g, Math.max(cw, cd) * 0.9);
    g.translate(cx, PLATFORM_TOP + 0.014 + 0.017, cz);
    push("stone", g);
  }

  // ── the tree: root flare + leaning tapered trunk + branches that END
  // inside the crown (they used to stop in mid-air) ────────────────────
  const flare = new THREE.CylinderGeometry(0.115, 0.17, 0.14, 12);
  scaleUV(flare, 0.4);
  flare.translate(TREE_X, GROUND + 0.07, TREE_Z);
  push("trunk", flare);
  const seg1 = new THREE.CylinderGeometry(0.082, 0.115, 0.5, 12);
  scaleUV(seg1, 0.5);
  seg1.rotateZ(0.03);
  seg1.translate(TREE_X + 0.01, GROUND + 0.38, TREE_Z);
  push("trunk", seg1);
  const seg2 = new THREE.CylinderGeometry(0.058, 0.082, 0.45, 10);
  scaleUV(seg2, 0.45);
  seg2.rotateZ(0.06);
  seg2.translate(TREE_X + 0.04, GROUND + 0.83, TREE_Z);
  push("trunk", seg2);
  const seg3 = new THREE.CylinderGeometry(0.04, 0.058, 0.42, 10);
  scaleUV(seg3, 0.4);
  seg3.rotateZ(0.04);
  seg3.translate(TREE_X + 0.07, GROUND + 1.24, TREE_Z);
  push("trunk", seg3);
  const b1 = new THREE.CylinderGeometry(0.02, 0.042, 0.72, 8);
  scaleUV(b1, 0.3);
  b1.rotateZ(0.6);
  b1.translate(TREE_X + 0.28, GROUND + 1.38, TREE_Z + 0.02);
  push("trunk", b1);
  const b2 = new THREE.CylinderGeometry(0.018, 0.038, 0.66, 8);
  scaleUV(b2, 0.3);
  b2.rotateZ(-0.7);
  b2.translate(TREE_X - 0.22, GROUND + 1.32, TREE_Z - 0.04);
  push("trunk", b2);
  const b3 = new THREE.CylinderGeometry(0.016, 0.03, 0.5, 8);
  scaleUV(b3, 0.25);
  b3.rotateX(-0.55);
  b3.translate(TREE_X + 0.02, GROUND + 1.3, TREE_Z - 0.2);
  push("trunk", b3);

  // trimmed topiary — jittered CLIPPED forms are the point here; v19b seats
  // each in a soil ring instead of resting on bare stone
  const hedgeAt = (r: number, x: number, y: number, z: number, seed: number) => {
    const g = jitter(new THREE.SphereGeometry(r, 22, 16), 0.07, seed);
    g.scale(1, 0.88, 1);
    g.translate(x, y, z);
    push("hedge", g);
    const ring = new THREE.CylinderGeometry(r * 0.85, r * 0.95, 0.024, 14);
    ring.translate(x, GROUND + 0.012, z);
    push("soil", ring);
  };
  // v19b: two of the v14 positions landed INSIDE the pool basin (caught at
  // 4× zoom — they stood in the water); relocated clear of the POOL rect
  hedgeAt(0.26, -0.82, GROUND + 0.19, 1.05, 3.1);
  hedgeAt(0.2, 0.58, GROUND + 0.14, -0.02, 7.7);
  hedgeAt(0.19, 0.34, GROUND + 0.13, 2.0, 11.4);
  hedgeAt(0.15, -0.95, GROUND + 0.1, 0.68, 15.2);
  hedgeAt(0.23, 1.15, GROUND + 0.16, 2.0, 19.6);

  // corten planters: walls + a proud rim, soil recessed below it (it used to
  // sit flush like a lid)
  const planter = (x: number, z: number) => {
    const g = new RoundedBoxGeometry(0.62, 0.2, 0.28, 2, 0.015);
    scaleUV(g, 0.4);
    g.translate(x, GROUND + 0.1, z);
    push("corten", g);
    const rim = new RoundedBoxGeometry(0.66, 0.026, 0.32, 2, 0.01);
    scaleUV(rim, 0.4);
    rim.translate(x, GROUND + 0.205, z);
    push("corten", rim);
    const soil = new THREE.BoxGeometry(0.56, 0.03, 0.22);
    scaleUV(soil, 0.5);
    soil.translate(x, GROUND + 0.175, z);
    push("soil", soil);
  };
  planter(-0.62, 0.5);
  planter(0.08, 0.72);

  // bollard bodies (LED bands + glows + pools are live meshes)
  for (const [x, , z] of LIGHTS) {
    const body = new THREE.CylinderGeometry(0.032, 0.032, 0.28, 12);
    scaleUV(body, 0.25);
    body.translate(x, GROUND + 0.14, z);
    push("bronze", body);
    const cap = new THREE.CylinderGeometry(0.035, 0.035, 0.018, 12);
    cap.translate(x, GROUND + 0.29, z);
    push("bronze", cap);
  }
  // the tree uplight's fixture body
  const fix = new THREE.CylinderGeometry(0.03, 0.038, 0.05, 10);
  fix.translate(TREE_X - 0.3, GROUND + 0.025, TREE_Z + 0.3);
  push("bronze", fix);

  const merged = collectParts(parts);

  // the canopy CORE — two dark inner masses so the card crown never reads
  // hollow, and the cheap shadow caster for the whole crown (alpha-tested
  // instanced cards would need a customDepthMaterial to cast; the core does
  // the job for free)
  const clumps: THREE.BufferGeometry[] = [];
  for (const [i, [r, x, y, z]] of CROWN.entries()) {
    if (i > 1) continue; // the two biggest shells only
    const g = jitter(new THREE.SphereGeometry(r * 0.82, 20, 14), 0.09, 1.3 + i * 4.6);
    g.scale(1, 0.85, 1);
    g.translate(x, y, z);
    clumps.push(g.toNonIndexed());
  }
  const core = mergeGeometries(clumps, false);
  clumps.forEach((g) => g.dispose());
  if (!core) throw new Error("canopy core merge failed");
  core.computeBoundingSphere();
  return { ...merged, canopyCore: core };
}

// a single grass blade: tapered, slightly bent card (3 segments), base at y=0.
// Short and DEEP green — the first pass shipped 40cm straw that swallowed the
// terrace and stayed bright at night.
const BLADE_H = 0.105;
function bladeGeometry(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(0.02, BLADE_H, 1, 3);
  g.translate(0, BLADE_H / 2, 0);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const root = new THREE.Color("#1D2513");
  const tip = new THREE.Color("#55663A");
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y01 = pos.getY(i) / BLADE_H;
    pos.setX(i, pos.getX(i) * (1 - 0.82 * y01)); // taper to the tip
    pos.setZ(i, pos.getZ(i) + y01 * y01 * 0.032); // natural bend
    c.lerpColors(root, tip, y01);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// planting zones: [cx, cz, rx, rz, weight] — beds, aprons, seams. The pool
// rect and planter interiors are rejected during scatter.
// grass lives in BEDS — stone must stay visible between them or the terrace
// reads as one hay box (first-pass lesson)
const GRASS_ZONES: [number, number, number, number, number][] = [
  [-0.62, 0.5, 0.38, 0.26, 0.2], // around planter A
  [0.08, 0.72, 0.38, 0.26, 0.18], // around planter B
  [-0.72, 1.08, 0.4, 0.22, 0.12], // left apron (above the pool)
  [TREE_X, TREE_Z, 0.42, 0.36, 0.22], // tree base ring
  [1.35, 0.0, 1.05, 0.2, 0.09], // back seam along the flagstone edge
  [1.5, 1.95, 0.85, 0.16, 0.08], // front seam
  [0.62, 1.2, 0.7, 0.16, 0.05], // between the path stones
  [2.62, 1.0, 0.14, 0.9, 0.06], // right edge seam
];
const inPool = (x: number, z: number) =>
  Math.abs(x - POOL.x) < POOL.w / 2 + 0.24 && Math.abs(z - POOL.z) < POOL.d / 2 + 0.24;
const inPlanter = (x: number, z: number) =>
  (Math.abs(x + 0.62) < 0.33 && Math.abs(z - 0.5) < 0.16) ||
  (Math.abs(x - 0.08) < 0.33 && Math.abs(z - 0.72) < 0.16);

export function GroundsScene() {
  const world = useWorld();
  const weather = useWeather();

  const group = useRef<THREE.Group>(null);
  const canopy = useRef<THREE.Group>(null);
  const leaves = useRef<THREE.InstancedMesh>(null);
  const stems = useRef<THREE.InstancedMesh>(null);
  const blooms = useRef<THREE.InstancedMesh>(null);
  const flies = useRef<THREE.InstancedMesh>(null);
  const moths = useRef<THREE.InstancedMesh>(null);
  const grass = useRef<THREE.InstancedMesh>(null);
  const clutter = useRef<THREE.InstancedMesh>(null);
  const cards = useRef<THREE.InstancedMesh>(null);
  const lightMats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const bandMats = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const streakMats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const sheenMat = useRef<THREE.MeshBasicMaterial>(null);
  const poolDecalMats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const waterMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const mothMat = useRef<THREE.MeshBasicMaterial>(null);
  const glareMat = useRef<THREE.MeshBasicMaterial>(null);
  const uplight = useRef<THREE.SpotLight>(null);
  // shader handles captured by onBeforeCompile (frame writes go through refs
  // — the react-hooks immutability rule forbids mutating memo-derived objects)
  const grassShader = useRef<{ uniforms: Record<string, { value: number }> } | null>(null);
  const cardShader = useRef<{ uniforms: Record<string, { value: number }> } | null>(null);
  const k = useRef(0);
  const flyK = useRef(0);

  const geos = useMemo(() => buildGrounds(), []);
  useEffect(
    () => () => {
      for (const key of Object.keys(geos) as (keyof typeof geos)[]) geos[key].dispose();
    },
    [geos],
  );
  const texture = useMemo(() => glowTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);

  // shared CC0 sets (drei-cached with HomeScene) + the procedural canvases
  const pbr = useTexture({
    concD: "/textures/concrete_floor_worn_02_diff_1k.jpg",
    concN: "/textures/concrete_floor_worn_02_nor_gl_1k.jpg",
    concR: "/textures/concrete_floor_worn_02_rough_1k.jpg",
    concA: "/textures/concrete_floor_worn_02_ao_1k.jpg",
    woodD: "/textures/brown_planks_09_diff_1k.jpg",
    woodN: "/textures/brown_planks_09_nor_gl_1k.jpg",
    woodR: "/textures/brown_planks_09_rough_1k.jpg",
    // v19: metal_plate_02 replaced by the brushed Metal009 set (see
    // HomeScene + SOURCES.md) — same keys, drei cache still shared
    metD: "/textures/metal009_color_1k.jpg",
    metN: "/textures/metal009_nor_gl_1k.jpg",
    metR: "/textures/metal009_rough_1k.jpg",
    metM: "/textures/metal009_metal_1k.jpg",
  });
  const foliage = useMemo(() => foliageTexture(), []);
  useEffect(() => () => foliage.dispose(), [foliage]);
  const bark = useMemo(() => barkTexture(), []);
  useEffect(() => () => bark.dispose(), [bark]);
  const leafCluster = useMemo(() => leafClusterTexture(), []);
  useEffect(() => () => leafCluster.dispose(), [leafCluster]);
  const petal = useMemo(() => petalTexture(), []);
  useEffect(() => () => petal.dispose(), [petal]);
  const leafShape = useMemo(() => leafTexture(), []);
  useEffect(() => () => leafShape.dispose(), [leafShape]);
  const waterNormal = useMemo(() => waterNormalTexture(), []);
  useEffect(() => () => waterNormal.dispose(), [waterNormal]);

  const gmats = useMemo(() => {
    const cfg = (t: THREE.Texture, srgb = false) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      return t;
    };
    const ao = (t: THREE.Texture) => {
      cfg(t);
      t.channel = 0;
      return t;
    };
    const std = (o: THREE.MeshStandardMaterialParameters) =>
      new THREE.MeshStandardMaterial({ dithering: true, ...o });
    return {
      stone: std({
        map: cfg(pbr.concD, true),
        normalMap: cfg(pbr.concN),
        roughnessMap: cfg(pbr.concR),
        aoMap: ao(pbr.concA),
        aoMapIntensity: 0.85,
        color: "#B8AFA4",
        envMapIntensity: 0.3,
      }),
      trunk: std({
        map: bark,
        bumpMap: bark,
        bumpScale: 0.05,
        color: "#8A7358",
        roughness: 0.92,
        envMapIntensity: 0.18,
      }),
      // v14 — was #E8EED8, nearly white: it read as pale fuzz rather than
      // leaves, and at 0.12 env it caught almost nothing off the Lightformer
      // rig every other surface here reflects. Deeper sage + real env pickup.
      foliage: std({
        map: foliage,
        bumpMap: foliage,
        bumpScale: 0.055,
        color: "#A9B893",
        roughness: 0.88,
        envMapIntensity: 0.22,
      }),
      // the canopy core sits deeper and darker than the cards
      canopyCore: std({
        map: foliage,
        bumpMap: foliage,
        bumpScale: 0.055,
        color: "#5E6B4C",
        roughness: 0.92,
        envMapIntensity: 0.12,
      }),
      bronze: std({
        map: cfg(pbr.metD, true),
        normalMap: cfg(pbr.metN),
        roughnessMap: cfg(pbr.metR),
        metalnessMap: cfg(pbr.metM),
        metalness: 1,
        color: "#8A7D6C",
        envMapIntensity: 1.0,
      }),
      // v19b: corten is FULLY MATTE weathering steel, not tinted machine
      // metal — metalness ~0, high varied roughness
      corten: std({
        map: cfg(pbr.metD, true),
        normalMap: cfg(pbr.metN),
        roughnessMap: cfg(pbr.metR),
        metalness: 0.06,
        roughness: 0.95,
        color: "#9A5A3C",
        envMapIntensity: 0.25,
      }),
      soil: std({
        map: cfg(pbr.concD, true),
        normalMap: cfg(pbr.concN),
        color: "#332A20",
        roughness: 1,
        envMapIntensity: 0.08,
      }),
    };
  }, [pbr, foliage, bark]);
  useEffect(() => () => Object.values(gmats).forEach((m) => m.dispose()), [gmats]);

  // blooms: crossed petal cards, sheened, per-instance warm color
  const bloomMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: petal,
        alphaTest: 0.4,
        side: THREE.DoubleSide,
        roughness: 0.55,
        sheen: 1,
        sheenColor: new THREE.Color("#E9C27E"),
        sheenRoughness: 0.6,
        envMapIntensity: 0.3,
      }),
    [petal],
  );
  useEffect(() => () => bloomMat.dispose(), [bloomMat]);
  const bloomGeo = useMemo(() => {
    const a = new THREE.PlaneGeometry(0.085, 0.085);
    const b = new THREE.PlaneGeometry(0.085, 0.085);
    b.rotateY(Math.PI / 2);
    const g = mergeGeometries([a.toNonIndexed(), b.toNonIndexed()], false)!;
    a.dispose();
    b.dispose();
    // lie the rosettes back so they face up-and-out like real blooms
    g.rotateX(-Math.PI / 2.6);
    return g;
  }, []);
  useEffect(() => () => bloomGeo.dispose(), [bloomGeo]);

  // grass: one InstancedMesh, wind in the VERTEX SHADER (never CPU matrices),
  // alpha-free tapered blades (no alpha-test needed, no N8AO poisoning)
  const full = world.tier === "full";
  const GRASS_COUNT = full ? 11000 : 3000;
  const CARD_COUNT = full ? 200 : 90;
  const grassGeo = useMemo(() => bladeGeometry(), []);
  useEffect(() => () => grassGeo.dispose(), [grassGeo]);
  const grassMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      envMapIntensity: 0.08,
      side: THREE.DoubleSide,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uWind = { value: 0.2 };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uWind;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
          {
            vec4 giPos = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            float hm = clamp(transformed.y / 0.105, 0.0, 1.0);
            float ph = giPos.x * 1.7 + giPos.z * 1.3;
            transformed.x += sin(ph + uTime * (1.1 + fract(ph * 7.31))) * hm * hm * uWind * 0.45;
          }
          #endif`,
        );
      grassShader.current = shader as unknown as { uniforms: Record<string, { value: number }> };
    };
    return m;
  }, []);
  useEffect(() => () => grassMat.dispose(), [grassMat]);

  // canopy cards: bent normals (normal = out from the crown center) so the
  // crown lights as one volume; alpha-TESTED cluster texture; slow flutter
  const cardMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      map: leafCluster,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      color: "#9AAA80",
      roughness: 0.85,
      envMapIntensity: 0.22,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uFlutter = { value: full ? 1 : 0 };
      shader.uniforms.uCrown = { value: CROWN_CENTER.clone() };
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uTime;\nuniform float uFlutter;\nuniform vec3 uCrown;",
        )
        .replace(
          "#include <beginnormal_vertex>",
          `#include <beginnormal_vertex>
          #ifdef USE_INSTANCING
          {
            vec3 cc = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            objectNormal = normalize(cc - uCrown);
          }
          #endif`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
          {
            vec4 giPos = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            float ph = dot(giPos.xz, vec2(3.7, 7.1));
            transformed.x += sin(uTime * (1.4 + fract(ph)) + ph) * 0.008 * uFlutter;
          }
          #endif`,
        );
      cardShader.current = shader as unknown as { uniforms: Record<string, { value: number }> };
    };
    return m;
  }, [leafCluster, full]);
  useEffect(() => () => cardMat.dispose(), [cardMat]);

  // clutter stones along the material seams
  const clutterMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#7A756C", roughness: 0.96, envMapIntensity: 0.1 }),
    [],
  );
  useEffect(() => () => clutterMat.dispose(), [clutterMat]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const flowers = Math.min(visitCount(), MAX_FLOWERS);
  const flowerSeeds = useMemo(() => {
    const rand = mulberry32(29);
    return Array.from({ length: MAX_FLOWERS }, () => ({
      r: rand(),
      planter: rand() > 0.5 ? 1 : 0,
      x: rand() * 0.44 - 0.22,
      z: rand() * 0.12 - 0.06,
      h: 0.2 + rand() * 0.14,
      lean: (rand() - 0.5) * 0.5, // 5-25° off vertical — never a lollipop
      yaw: rand() * Math.PI * 2,
    }));
  }, []);
  const leafSeeds = useMemo(() => {
    const rand = mulberry32(61);
    return Array.from({ length: LEAF_COUNT }, () => rand());
  }, []);
  const flySeeds = useMemo(() => {
    const rand = mulberry32(77);
    return Array.from({ length: FLY_COUNT }, () => rand());
  }, []);
  const mothSeeds = useMemo(() => {
    const rand = mulberry32(83);
    return Array.from({ length: MOTH_COUNT }, (_, i) => ({
      light: i % LIGHTS.length,
      a: 0.9 + rand() * 1.4,
      b: 1.3 + rand() * 1.6,
      p: rand() * Math.PI * 2,
      r: 0.07 + rand() * 0.1,
    }));
  }, []);

  // one warm color per bloom, set once (the bank's instanceColor pattern)
  const bloomColors = useMemo(() => {
    const rand = mulberry32(41);
    const arr = new Float32Array(MAX_FLOWERS * 3);
    const c = new THREE.Color();
    for (let i = 0; i < MAX_FLOWERS; i++) {
      c.set(BLOOM_PALETTE[Math.floor(rand() * BLOOM_PALETTE.length)]);
      c.multiplyScalar(0.72 + rand() * 0.14);
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    return arr;
  }, []);
  useEffect(() => {
    const m = blooms.current;
    if (!m) return;
    m.instanceColor = new THREE.InstancedBufferAttribute(bloomColors, 3);
    m.instanceColor.needsUpdate = true;
  }, [bloomColors]);

  // static scatter: grass + clutter + canopy cards, matrices written ONCE
  useEffect(() => {
    const gm = grass.current;
    if (gm) {
      const rand = mulberry32(7);
      const totalW = GRASS_ZONES.reduce((s, z) => s + z[4], 0);
      let idx = 0;
      for (const [cx, cz, rx, rz, w] of GRASS_ZONES) {
        const n = Math.round((w / totalW) * GRASS_COUNT);
        for (let i = 0; i < n && idx < GRASS_COUNT; i++) {
          let x = 0;
          let z = 0;
          let ok = false;
          for (let tries = 0; tries < 8 && !ok; tries++) {
            x = cx + (rand() * 2 - 1) * rx;
            z = cz + (rand() * 2 - 1) * rz;
            ok = !inPool(x, z) && !inPlanter(x, z);
          }
          if (!ok) continue;
          dummy.position.set(x, GROUND - 0.004, z);
          dummy.rotation.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.22);
          const s = (full ? 0.6 : 0.85) + rand() * 0.5;
          dummy.scale.set(s, s * (0.75 + rand() * 0.45), s);
          dummy.updateMatrix();
          gm.setMatrixAt(idx++, dummy.matrix);
        }
      }
      gm.count = idx;
      gm.instanceMatrix.needsUpdate = true;
    }
    const cl = clutter.current;
    if (cl) {
      const rand = mulberry32(19);
      // seams: terrace perimeter, tree flare, planter feet, pool coping
      const seams: [number, number, number, number][] = [
        [0.8, -0.42, 1.9, 0.06],
        [0.8, 2.2, 1.85, 0.06],
        [-1.02, 0.9, 0.06, 1.3],
        [2.62, 0.9, 0.06, 1.3],
        [TREE_X, TREE_Z, 0.24, 0.24],
        [-0.62, 0.5, 0.38, 0.2],
        [0.08, 0.72, 0.38, 0.2],
        [POOL.x, POOL.z, POOL.w / 2 + 0.16, POOL.d / 2 + 0.16],
      ];
      for (let i = 0; i < 150; i++) {
        const [cx, cz, rx, rz] = seams[Math.floor(rand() * seams.length)];
        const x = cx + (rand() * 2 - 1) * rx;
        const z = cz + (rand() * 2 - 1) * rz;
        if (inPool(x, z)) {
          dummy.scale.setScalar(0.0001);
        } else {
          dummy.scale.set(0.7 + rand() * 0.8, 0.5 + rand() * 0.5, 0.7 + rand() * 0.8);
        }
        dummy.position.set(x, GROUND - 0.002, z);
        dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, 0);
        dummy.updateMatrix();
        cl.setMatrixAt(i, dummy.matrix);
      }
      cl.instanceMatrix.needsUpdate = true;
    }
    const cd = cards.current;
    if (cd) {
      const rand = mulberry32(37);
      const totalR = CROWN.reduce((s, c) => s + c[0] * c[0], 0);
      let idx = 0;
      for (const [r, x, y, z] of CROWN) {
        const n = Math.round(((r * r) / totalR) * CARD_COUNT);
        for (let i = 0; i < n && idx < CARD_COUNT; i++) {
          // point on the (slightly squashed) shell, biased outward
          const th = rand() * Math.PI * 2;
          const ph = Math.acos(2 * rand() - 1);
          const rr = r * (0.82 + rand() * 0.3);
          dummy.position.set(
            x + Math.sin(ph) * Math.cos(th) * rr,
            y + Math.cos(ph) * rr * 0.85,
            z + Math.sin(ph) * Math.sin(th) * rr,
          );
          dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
          const s = 0.8 + rand() * 0.7;
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          cd.setMatrixAt(idx++, dummy.matrix);
        }
      }
      cd.count = idx;
      cd.instanceMatrix.needsUpdate = true;
    }
  }, [GRASS_COUNT, CARD_COUNT, dummy, full]);

  const size = useThree((s) => s.size);
  const viewport = useThree((s) => s.viewport);
  const layout = useMemo(() => {
    const zk = (CAMERA_Z - 2) / CAMERA_Z;
    const halfH = (viewport.height / 2) * zk;
    const halfW = (viewport.width / 2) * zk;
    const desktop = size.width >= 1180;
    return {
      on: size.width >= 768,
      // v14: 5.7 -> 6.1 and baseY -0.65 -> -0.79. The old numbers were tuned
      // when the ThoughtCard was shorter (pre-v12 essay-door row); the crown
      // ended up 100px inside the card. Moving the tree right does most of
      // the work — this is the remaining clearance.
      //
      // NOTE `viewport` is in WORLD units and its height is fixed by the
      // camera, so scale/baseY are identical at every viewport — but the
      // card's position is in PIXELS. A taller viewport therefore maps the
      // same world y further down and eats the gap: 1440x900 measured 54px
      // of clearance while 2000x1000 measured 1px. These numbers are set from
      // the WORST case (tallest viewport); re-measure both after any change,
      // never just the one you happen to have open.
      scale: halfH / (desktop ? 6.3 : 6.0),
      x: desktop ? -halfW * 0.54 : -halfW * 0.58,
      baseY: -halfH * 0.84,
    };
  }, [viewport.height, viewport.width, size.width]);

  // the uplight aims at the crown from the fixture
  const uplightTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(TREE_X, GROUND + 1.45, TREE_Z);
    return o;
  }, []);

  useFrame((state, d) => {
    const g = group.current;
    if (!g) return;
    const heroP = world.progress.hero.get();
    const active = layout.on && world.gatePhase !== "pending" && heroP > 0.05;
    const target = active ? 1 : 0;
    k.current = THREE.MathUtils.damp(k.current, target, target < k.current ? 3.5 : 1.1, d);
    const on = k.current > 0.02;
    g.visible = on;
    if (!on) return;

    const t = state.clock.elapsedTime;
    const night = effNight(weather.isNight ? 1 : 0);
    const wind = WIND[weather.condition] ?? 0.2;

    g.position.set(layout.x, layout.baseY + (1 - k.current) * -4.0, 2);
    g.scale.setScalar(layout.scale * (0.97 + 0.03 * k.current));

    // the crown breathes with the sky's wind (cards + core sway as one body)
    if (canopy.current) {
      canopy.current.rotation.z = Math.sin(t * 0.5) * wind * 0.05;
      canopy.current.rotation.x = Math.sin(t * 0.37 + 1.4) * wind * 0.03;
    }
    // GPU wind for the grass + canopy flutter (handles captured by
    // onBeforeCompile into refs — frame writes stay ref-rooted)
    if (grassShader.current) {
      grassShader.current.uniforms.uTime.value = t;
      grassShader.current.uniforms.uWind.value = wind;
    }
    if (cardShader.current) cardShader.current.uniforms.uTime.value = t;

    // the pool's surface drifts — dual-axis scroll, barely
    const wm = waterMatRef.current;
    if (wm?.normalMap) {
      wm.normalMap.offset.x += d * 0.008;
      wm.normalMap.offset.y += d * 0.005;
    }
    // the standing shimmer columns breathe slightly — still under Bloom
    for (let i = 0; i < streakMats.current.length; i++) {
      const sm = streakMats.current[i];
      if (sm) sm.opacity = k.current * night * 0.32 * (0.82 + 0.18 * Math.sin(t * 1.3 + i * 2.4));
    }
    // the sky-sheen over the whole surface is what makes it read as WATER —
    // a top-down plane mostly mirrors the dark zenith, so it needs help
    if (sheenMat.current) sheenMat.current.opacity = k.current * (0.07 + night * 0.17);

    // a few slow leaves on the wind
    const lv = leaves.current;
    if (lv) {
      for (let i = 0; i < LEAF_COUNT; i++) {
        const seed = leafSeeds[i];
        const cycle = (t * (0.05 + seed * 0.04) + seed) % 1;
        dummy.position.set(
          TREE_X - 0.6 + Math.sin(seed * 9) * 0.5 + cycle * (0.5 + wind * 1.3) + Math.sin(t * 0.8 + seed * 12) * 0.08,
          GROUND + 1.55 - cycle * 1.5,
          TREE_Z + Math.sin(seed * 17) * 0.3,
        );
        dummy.rotation.set(t * (0.6 + seed), 0, t * (0.8 + seed * 0.5));
        const s = 0.05 * k.current * Math.sin(Math.min(cycle * 6, 1) * Math.PI * 0.5);
        dummy.scale.setScalar(Math.max(s, 0.001));
        dummy.updateMatrix();
        lv.setMatrixAt(i, dummy.matrix);
      }
      lv.instanceMatrix.needsUpdate = true;
    }

    // the garden sways — stems lean (never vertical), petal heads nod
    const sway = (i: number) => Math.sin(t * (0.9 + flowerSeeds[i].r * 0.5) + flowerSeeds[i].r * 20) * 0.05;
    const st = stems.current;
    const bl = blooms.current;
    if (st && bl) {
      for (let i = 0; i < flowers; i++) {
        const f = flowerSeeds[i];
        const px = (f.planter ? 0.08 : -0.62) + f.x;
        const pz = (f.planter ? 0.72 : 0.5) + f.z;
        const baseY = GROUND + 0.19;
        const leanNow = f.lean + sway(i) * 1.6;
        // the newest flower is this visit's — the hero of the bed
        const hero = i === flowers - 1 ? 1.3 : 1;
        dummy.position.set(px + leanNow * f.h * 0.45, baseY + f.h / 2, pz);
        dummy.rotation.set(0, f.yaw, leanNow);
        dummy.scale.set(k.current, k.current * hero, k.current);
        dummy.updateMatrix();
        st.setMatrixAt(i, dummy.matrix);
        dummy.position.set(px + leanNow * (f.h + 0.05), baseY + f.h * hero + 0.015, pz);
        dummy.rotation.set(0, f.yaw, leanNow * 0.7);
        dummy.scale.setScalar(k.current * (0.8 + f.r * 0.4) * hero);
        dummy.updateMatrix();
        bl.setMatrixAt(i, dummy.matrix);
      }
      st.count = flowers;
      bl.count = flowers;
      st.instanceMatrix.needsUpdate = true;
      bl.instanceMatrix.needsUpdate = true;
    }

    // bollards: soft by day, guiding by night — now with real pools
    for (let i = 0; i < LIGHTS.length; i++) {
      const glow = lightMats.current[i];
      const breathe = 1 + 0.08 * Math.sin(t * 0.9 + i * 2.1);
      if (glow) glow.opacity = k.current * (0.2 + night * 0.5) * breathe;
      const band = bandMats.current[i];
      if (band) band.emissiveIntensity = (0.35 + night * 1.7) * breathe * k.current;
    }
    for (const pm of poolDecalMats.current) {
      if (pm) pm.opacity = k.current * night * 0.3;
    }
    if (glareMat.current) glareMat.current.opacity = k.current * night * 0.5;
    if (uplight.current) uplight.current.intensity = night * 1.7 * k.current;

    // moths live inside the light pools after dark (the charm budget)
    const mo = moths.current;
    if (mo) {
      const mk = flyK.current; // share the firefly ramp
      mo.visible = mk > 0.01;
      if (mo.visible) {
        for (let i = 0; i < MOTH_COUNT; i++) {
          const m = mothSeeds[i];
          const L = LIGHTS[m.light];
          dummy.position.set(
            L[0] + Math.sin(t * m.a + m.p) * m.r,
            L[1] + 0.02 + Math.sin(t * m.b + m.p * 1.7) * m.r * 0.5,
            L[2] + Math.cos(t * m.a * 0.8 + m.p) * m.r,
          );
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(Math.max(0.016 * mk * (0.7 + 0.3 * Math.sin(t * 9 + m.p)), 0.001));
          dummy.updateMatrix();
          mo.setMatrixAt(i, dummy.matrix);
        }
        mo.instanceMatrix.needsUpdate = true;
      }
      if (mothMat.current) mothMat.current.opacity = mk * (0.25 + night * 0.6);
    }

    // fireflies gather over the garden after dark (kind skies, full tier)
    const fl = flies.current;
    if (fl) {
      const want =
        night > 0.5 && world.tier === "full" && FLY_SKIES.has(weather.condition) ? k.current : 0;
      flyK.current = THREE.MathUtils.damp(flyK.current, want, 1.5, d);
      fl.visible = flyK.current > 0.01;
      if (fl.visible) {
        for (let i = 0; i < FLY_COUNT; i++) {
          const seed = flySeeds[i];
          const blink = Math.max(0, Math.sin(t * (0.7 + seed * 0.9) + seed * 40)) ** 2;
          dummy.position.set(
            -0.3 + Math.sin(t * (0.11 + seed * 0.09) + seed * 31) * 0.9,
            GROUND + 0.55 + Math.sin(t * (0.16 + seed * 0.12) + seed * 17) * 0.3,
            0.6 + Math.sin(seed * 11) * 0.25,
          );
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(Math.max(0.05 * (0.35 + blink) * flyK.current, 0.001));
          dummy.updateMatrix();
          fl.setMatrixAt(i, dummy.matrix);
        }
        fl.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group ref={group} visible={false}>
      {/* v14 — the grounds' own shadow caster. The stone has carried
          `receiveShadow` since v10, but NOTHING cast and no shadow light
          reached here (HomeScene keeps its own caster with an ortho camera of
          ±3.6 sized around the villa), so the flag was inert and every object
          sat pasted on the terrace with zero contact. That — not the
          textures, which are already the villa's CC0 PBR sets — is what made
          this read as a flat toy. Ortho box is sized to the terrace. */}
      {full && (
        <directionalLight
          castShadow
          position={[2.2, 4.2, 2.6]}
          intensity={0.42}
          color="#E8C9A8"
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0006}
        >
          <orthographicCamera attach="shadow-camera" args={[-2.6, 2.6, 2.6, -2.6, 0.1, 12]} />
        </directionalLight>
      )}
      {/* v19b night lighting (research rank #1): two REAL point lights at the
          path bollards — pools of light with darkness between them */}
      {full && (
        <>
          <pointLight position={[LIGHTS[0][0], LIGHTS[0][1] + 0.05, LIGHTS[0][2]]} intensity={0.55} distance={1.4} decay={2} color="#E9C27E" />
          <pointLight position={[LIGHTS[1][0], LIGHTS[1][1] + 0.05, LIGHTS[1][2]]} intensity={0.5} distance={1.3} decay={2} color="#E9C27E" />
          {/* the specimen tree's uplight — what makes the canopy readable at
              night instead of a black blob */}
          <spotLight
            ref={uplight}
            position={[TREE_X - 0.3, GROUND + 0.05, TREE_Z + 0.3]}
            target={uplightTarget}
            angle={0.55}
            penumbra={0.85}
            distance={3.2}
            decay={1.6}
            intensity={0}
            color="#E8C9A8"
          />
        </>
      )}
      <primitive object={uplightTarget} />
      {/* soft contact pool — radial falloff, never a hard-edged disc (v19) */}
      <mesh position={[0.8, -0.12, 0.9]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.4, 4.6]} />
        <meshBasicMaterial color="#0d0a08" alphaMap={texture} transparent opacity={0.42} depthWrite={false} />
      </mesh>
      <mesh geometry={geos.stone} material={gmats.stone} receiveShadow castShadow />
      <mesh geometry={geos.trunk} material={gmats.trunk} castShadow />
      <mesh geometry={geos.hedge} material={gmats.foliage} castShadow receiveShadow />
      <mesh geometry={geos.corten} material={gmats.corten} castShadow receiveShadow />
      <mesh geometry={geos.soil} material={gmats.soil} receiveShadow />
      <mesh geometry={geos.bronze} material={gmats.bronze} castShadow />
      {/* the crown: dark core (the cheap shadow caster) + ~200 bent-normal
          leaf-cluster cards, all swaying as one body */}
      <group ref={canopy}>
        <mesh geometry={geos.canopyCore} material={gmats.canopyCore} castShadow />
        <instancedMesh
          ref={cards}
          args={[undefined, undefined, CARD_COUNT]}
          material={cardMat}
          frustumCulled={false}
        >
          <planeGeometry args={[0.34, 0.26]} />
        </instancedMesh>
      </group>
      {/* the meadow — one InstancedMesh, wind on the GPU */}
      <instancedMesh
        ref={grass}
        args={[undefined, undefined, GRASS_COUNT]}
        geometry={grassGeo}
        material={grassMat}
        frustumCulled={false}
      />
      {/* seam clutter — small stones where materials meet */}
      <instancedMesh ref={clutter} args={[undefined, undefined, 150]} material={clutterMat} frustumCulled={false}>
        <icosahedronGeometry args={[0.016, 0]} />
      </instancedMesh>
      {/* the reflecting pool: still dark water (env + scrolled normals —
          NEVER a reflector pass) + the mirrored-light streak cheat */}
      <mesh position={[POOL.x, PLATFORM_TOP + 0.018, POOL.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[POOL.w, POOL.d]} />
        <meshPhysicalMaterial
          ref={waterMatRef}
          color="#111823"
          roughness={0.05}
          metalness={0}
          clearcoat={1}
          clearcoatRoughness={0.1}
          normalMap={waterNormal}
          normalScale={new THREE.Vector2(0.1, 0.1)}
          envMapIntensity={2.2}
          // a whisper of cool self-light: ACES + the warm garden lights kept
          // re-warming the surface until it read as stone (measured, not
          // guessed: water sampled (48,41,44) — indistinguishable from slab)
          emissive="#0A1220"
          emissiveIntensity={0.55}
        />
      </mesh>
      {/* the sky's sheen across the whole surface — cool, faint, always on */}
      <mesh position={[POOL.x, PLATFORM_TOP + 0.021, POOL.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[POOL.w - 0.04, POOL.d - 0.04]} />
        <meshBasicMaterial
          ref={sheenMat}
          map={texture}
          color={new THREE.Color("#8FA3C8").multiplyScalar(0.8)}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {/* the mirrored lights STAND UP out of the water — flat quads at this
          ~21° camera foreshorten to a dozen invisible pixels (measured);
          vertical shimmer columns are how night water actually reads */}
      <group>
        {(
          [
            [POOL.x - 0.28, POOL.z + 0.02, 0.09, 0.2],
            [POOL.x + 0.08, POOL.z, 0.12, 0.26],
            [POOL.x + 0.4, POOL.z + 0.04, 0.07, 0.17],
          ] as const
        ).map(([x, z, w, h], i) => (
          <mesh key={i} position={[x, PLATFORM_TOP + 0.018 + h / 2, z]}>
            <planeGeometry args={[w, h]} />
            <meshBasicMaterial
              ref={(m) => {
                streakMats.current[i] = m;
              }}
              map={texture}
              color={new THREE.Color("#E9C27E").multiplyScalar(0.95)}
              transparent
              opacity={0}
              depthWrite={false}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        ))}
      </group>
      {/* bollard LED bands + halos + their pools on the ground */}
      {LIGHTS.map((p, i) => (
        <group key={i}>
          <mesh position={[p[0], p[1] - 0.06, p[2]]}>
            <cylinderGeometry args={[0.034, 0.034, 0.026, 12]} />
            <meshStandardMaterial
              ref={(m) => {
                bandMats.current[i] = m;
              }}
              color="#2A2118"
              emissive="#E9C27E"
              emissiveIntensity={0}
              roughness={0.5}
              toneMapped={false}
            />
          </mesh>
          <mesh position={p}>
            <planeGeometry args={[0.14, 0.14]} />
            <meshBasicMaterial
              ref={(m) => {
                lightMats.current[i] = m;
              }}
              map={texture}
              color={new THREE.Color("#E9C27E").multiplyScalar(2.0)}
              transparent
              opacity={0}
              depthWrite={false}
              toneMapped={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </group>
      ))}
      {/* warm pool decals under the bollards (night-keyed via ref array) */}
      {LIGHTS.map((p, i) => (
        <mesh key={`pool${i}`} position={[p[0], GROUND + 0.006, p[2]]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.62, 0.62]} />
          <meshBasicMaterial
            ref={(m) => {
              poolDecalMats.current[i] = m;
            }}
            map={texture}
            color={new THREE.Color("#E9C27E").multiplyScalar(0.55)}
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
      {/* the uplight fixture's glare */}
      <mesh position={[TREE_X - 0.3, GROUND + 0.075, TREE_Z + 0.3]} rotation={[-Math.PI / 3, 0, 0]}>
        <planeGeometry args={[0.16, 0.16]} />
        <meshBasicMaterial
          ref={glareMat}
          map={texture}
          color={new THREE.Color("#E8C9A8").multiplyScalar(1.2)}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {/* the visitor's garden — stems + crossed petal rosettes, one per visit */}
      <instancedMesh ref={stems} args={[undefined, undefined, MAX_FLOWERS]} frustumCulled={false}>
        <coneGeometry args={[0.008, 0.26, 6]} />
        <meshStandardMaterial color="#3C452B" roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        ref={blooms}
        args={[undefined, undefined, MAX_FLOWERS]}
        geometry={bloomGeo}
        material={bloomMat}
        frustumCulled={false}
      />
      {/* a few slow leaves (leaf-shaped now, not confetti) */}
      <instancedMesh ref={leaves} args={[undefined, undefined, LEAF_COUNT]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshStandardMaterial
          map={leafShape}
          alphaTest={0.4}
          color="#8C9459"
          roughness={0.9}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
      {/* moths inside the light pools */}
      <instancedMesh ref={moths} args={[undefined, undefined, MOTH_COUNT]} frustumCulled={false} visible={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          ref={mothMat}
          map={texture}
          color={new THREE.Color("#E9C27E").multiplyScalar(1.5)}
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>
      {/* fireflies over the garden */}
      <instancedMesh ref={flies} args={[undefined, undefined, FLY_COUNT]} frustumCulled={false} visible={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={texture}
          color={new THREE.Color("#E9C27E").multiplyScalar(2.0)}
          transparent
          opacity={0.9}
          depthWrite={false}
          toneMapped={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>
    </group>
  );
}
