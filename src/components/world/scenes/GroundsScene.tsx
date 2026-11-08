"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useWorld } from "../WorldProvider";
import { useCompressedTexture } from "../assetPipeline";
import { CAMERA_Z, WARM, mulberry32 } from "../constants";
import { effNight } from "../sunScrub";
import { cloudTexture } from "../GateField";
import {
  SANCTUARY_SLOT,
  clearElementAnchors,
  writeElementAnchor,
  type ElementKey,
} from "../homeBridge";
import { collectParts, scaleUV, type PartsBag } from "./houseGeometry";
import { WIND } from "./HomeScene";
import { glowTexture } from "./SkyScene";
import { useWeather } from "@/lib/useWeather";

/**
 * THE SANCTUARY (v35, owner: "garden should look like … not garden but 5
 * element all having like water, air, mountain, for meditation place"). The
 * estate's left third is a meditation terrace built from the pancha
 * mahabhuta, arranged around ONE seat:
 *
 *   EARTH  — a stone peak at the terrace's right end (the old tree's slot,
 *            beside the ThoughtCard's x-band — the v14 clearance law), snow
 *            on its up-facing shoulders
 *   WATER  — a still pool (the v19b water: env + scrolled normals, never a
 *            reflector pass) fed by a thin waterfall off a ledge of the peak
 *   FIRE   — a stone bowl holding a real flame; the sanctuary's ONE
 *            designated Bloom bright
 *   AIR    — prayer flags in the five colours (blue space · white air · red
 *            fire · green water · yellow earth), plain cloth, fluttering with
 *            the REAL Dallas wind (WIND, in the vertex shader)
 *   SPACE  — a standing stone ring: an open circle that frames the sky
 *
 * The visitor's mark: one floating butter lamp per visit on the pool —
 * exactly min(visits, 14), never padded (the old flower contract, kept).
 * Every element projects an anchor for Hero's hover chips (ELEMENT_ANCHORS).
 *
 * Laws kept from the garden: same slot + layout (≥1180 only — below it the home stacks like a phone), same presence
 * gate, same light COUNT (1 shadow directional · 2 points · 1 spot on full —
 * the count is scene-global, changing it recompiles every lit program), no
 * gl_Points, no Math.random in render, everything under the Bloom threshold
 * except the flame core. Tall things stay right of local x ≈ 1.5 — left of
 * that the terrace sits UNDER the ThoughtCard and must stay low.
 */

const MAX_LAMPS = 14;
const MIST_COUNT = 3;
const SANCTUARY_TEXTURES = {
  concD: "/textures/concrete_floor_worn_02_diff_1k.jpg",
  concN: "/textures/concrete_floor_worn_02_nor_gl_1k.jpg",
  concR: "/textures/concrete_floor_worn_02_rough_1k.jpg",
  concA: "/textures/concrete_floor_worn_02_ao_1k.jpg",
  metD: "/textures/metal009_color_1k.jpg",
  metN: "/textures/metal009_nor_gl_1k.jpg",
  metR: "/textures/metal009_rough_1k.jpg",
  metM: "/textures/metal009_metal_1k.jpg",
} as const;
const PLATFORM_TOP = 0.1;
// flagstones ride a gravel bed on the platform — the walking surface
const GROUND = PLATFORM_TOP + 0.048;
// the five elements, placed (local units; 1 unit ≈ 1.9 m). The terrace sits
// in the strip between the ThoughtCard and the villa, UNDER the oracle dial:
// the peak stands at the LEFT end (in the gap where the dial's round edge
// curves away), and everything right of it stays low (measured clearance)
const PEAK = { x: -0.45, z: 0.35, r: 0.78, h: 1.6 };
const POOL = { x: 0.62, z: 1.22, w: 1.05, d: 0.62 };
// the ledge grows OUT of the peak's right flank (it floated in v35's first
// pass — measured gap 0.2), and the fall drops off its lip into the pool
const LEDGE = { x: -0.06, y: 0.8, z: 0.72, r: 0.24 };
const FALL = { x: 0.14, top: 0.84, z: 0.97, w: 0.11 };
const FIRE = { x: 2.22, z: 1.76 };
const SEAT = { x: 1.6, z: 1.6 };
const RING = { x: 2.22, z: 0.5, r: 0.36, tube: 0.045 };
const POLE = { x: 1.62, z: 0.12, h: 0.82 };
const FLAG_COUNT = 15;
// the five flag colours, in the traditional order — cloth, lit, never brights
const FLAG_COLORS = ["#2F5AA0", "#C4BFB3", "#A83A2E", "#3C7E4C", "#C9A33A"];

// one lamp per visit, read once per page load (HomeScene's lastRoom pattern)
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

/** Soft pseudo-normal map for the pool (kept from v19b). */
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

/** Raked gravel — the meditation garden's ground (procedural; zero bytes
 *  shipped): fine grain under parallel rake grooves. */
function rakedTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#77736B";
  ctx.fillRect(0, 0, size, size);
  const rand = mulberry32(19);
  for (let i = 0; i < 2600; i++) {
    const v = 90 + Math.floor(rand() * 60);
    ctx.fillStyle = `rgba(${v},${v - 3},${v - 8},0.5)`;
    ctx.fillRect(rand() * size, rand() * size, 1.4, 1.4);
  }
  for (let y = 0; y < size; y += 16) {
    const g = ctx.createLinearGradient(0, y, 0, y + 16);
    g.addColorStop(0, "rgba(40,38,34,0.38)");
    g.addColorStop(0.35, "rgba(40,38,34,0)");
    g.addColorStop(0.7, "rgba(200,196,188,0.16)");
    g.addColorStop(1, "rgba(40,38,34,0.3)");
    ctx.fillStyle = g;
    ctx.fillRect(0, y, size, 16);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(5, 4);
  t.anisotropy = 4;
  return t;
}

// deterministic value noise (no Math.random — the purity rule)
const hash3 = (x: number, y: number, z: number) => {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
};
function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const xf = x - xi;
  const yf = y - yi;
  const zf = z - zi;
  const s = (t: number) => t * t * (3 - 2 * t);
  const u = s(xf);
  const v = s(yf);
  const w = s(zf);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz);
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  );
}
const fbm = (x: number, y: number, z: number) =>
  noise3(x, y, z) * 0.55 + noise3(x * 2.1, y * 2.1, z * 2.1) * 0.28 + noise3(x * 4.3, y * 4.3, z * 4.3) * 0.17;

// organic silhouette without seam cracks: displacement keyed to POSITION
function jitter(g: THREE.BufferGeometry, amp: number, seed: number) {
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const f = hash3(v.x + seed, v.y, v.z);
    v.multiplyScalar(1 + (f - 0.5) * amp);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

// cool Himalayan granite (the terrace stays warm — the peak reads as FAR)
const STONE_TINT = new THREE.Color("#48474A");
const SNOW = new THREE.Color("#C4C6C9");
const paint = (g: THREE.BufferGeometry, c: THREE.Color) => {
  const n = g.getAttribute("position").count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return g;
};

/** The peak: a noise-carved icosphere tapering to a summit, its up-facing
 *  shoulders dusted with snow (vertex colour), plus the waterfall ledge and a
 *  few boulders — all one vertex-coloured geometry. */
function buildEarth(): THREE.BufferGeometry {
  // WELD first: an icosphere is non-indexed, so computeVertexNormals gives
  // one normal per face and the peak reads as a faceted low-poly cone
  // (caught on the first screenshot). Welded, the normals smooth.
  // detail is LINEAR in three (20·(d+1)² faces): d5 was 720 triangles, far
  // too few for crags; d40 ≈ 33.6k
  const raw = new THREE.IcosahedronGeometry(1, 40);
  raw.deleteAttribute("normal");
  raw.deleteAttribute("uv");
  const peak = mergeVertices(raw, 1e-4);
  raw.dispose();
  const pos = peak.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const yn = (v.y + 1) / 2; // 0 base → 1 summit
    const ang = Math.atan2(v.z, v.x);
    // a massif, not a spire: broad shoulders, a main summit and a lower
    // second one to the west, ridges at low frequency
    const shoulder = 1 + 0.32 * Math.max(0, Math.cos(ang - Math.PI)) * Math.sin(Math.PI * yn);
    const taper = Math.pow(Math.max(1 - yn, 0), 1.15) * 0.95 + 0.05;
    const carve = 0.8 + 0.36 * fbm(v.x * 1.9 + 3.1, v.y * 2.2, v.z * 1.9 - 1.7);
    // crags: RIDGED noise (1 − |2n − 1|) at a middle frequency gives the
    // knife-edge buttresses a smooth fbm never makes
    const rn = noise3(v.x * 5.2 + 11, v.y * 4.1, v.z * 5.2 - 4);
    const crag = 1 - (1 - Math.abs(rn * 2 - 1)) * 0.42 * Math.sin(Math.PI * Math.min(1, yn * 1.3));
    const ridge = 1 - Math.pow(Math.abs(Math.sin(ang * 3 + v.y * 1.6)), 4) * 0.16;
    const rr = PEAK.r * taper * carve * ridge * shoulder * crag;
    const len = Math.hypot(v.x, v.z) || 1;
    const k = Math.min(1, len * 1.6);
    // the summit leans a little east — no mountain is a cone
    const lean = 0.12 * yn * yn;
    pos.setXYZ(i, (v.x / len) * rr * k + lean, yn * PEAK.h * (0.94 + 0.12 * fbm(v.x * 3, 0, v.z * 3)), (v.z / len) * rr * k * 0.8);
  }
  peak.computeVertexNormals();
  // box-ish UVs for the stone map (the welded sphere lost its own)
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) + pos.getZ(i)) * 2.2;
    uvs[i * 2 + 1] = pos.getY(i) * 2.2;
  }
  peak.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  // snow where it is high AND faces up
  const nor = peak.getAttribute("normal") as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const yn = pos.getY(i) / PEAK.h;
    const up = nor.getY(i);
    // snow holds on the high faces, even steep ones (real peaks), thinning
    // where the rock is near-vertical
    const s = THREE.MathUtils.smoothstep(yn, 0.52, 0.7) * THREE.MathUtils.smoothstep(up, -0.15, 0.3);
    // strata: faint horizontal bands + grain, darker in the crevices
    const strata = 0.9 + 0.12 * Math.sin(pos.getY(i) * 34 + fbm(pos.getX(i) * 4, 0, pos.getZ(i) * 4) * 6);
    const shade = (0.8 + 0.28 * hash3(pos.getX(i) * 9, pos.getY(i) * 9, pos.getZ(i) * 9)) * strata * (0.78 + 0.22 * Math.max(up, 0));
    c.copy(STONE_TINT).multiplyScalar(shade).lerp(SNOW, s);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  peak.setAttribute("color", new THREE.BufferAttribute(col, 3));
  peak.translate(PEAK.x, GROUND - 0.12, PEAK.z);

  const parts: THREE.BufferGeometry[] = [peak];
  // the waterfall's ledge + boulders at the peak's foot and by the pool
  const rocks: [number, number, number, number][] = [
    [LEDGE.x, LEDGE.y, LEDGE.z, LEDGE.r],
    [0.32, GROUND + 0.07, 0.62, 0.16],
    [-1.0, GROUND + 0.06, 0.95, 0.2],
    [-0.18, GROUND + 0.05, 1.05, 0.12],
    [1.36, GROUND + 0.04, 1.66, 0.09],
  ];
  rocks.forEach(([x, y, z, r], i) => {
    const g = jitter(new THREE.IcosahedronGeometry(r, 2), 0.38, i * 7.3);
    g.scale(1, 0.72, 0.9);
    g.translate(x, y, z);
    scaleUV(g, 2);
    parts.push(paint(g, STONE_TINT.clone().multiplyScalar(0.9 + i * 0.03)));
  });
  const merged = mergeGeometries(
    parts.map((g) => (g.index ? g.toNonIndexed() : g)),
    false,
  )!;
  parts.forEach((g) => g.dispose());
  return merged;
}

type SKey = "stone" | "soil" | "bronze" | "gravel";

// field flagstones [x, z, w, d, rot] — broken, slightly rotated (v19b law)
const FLAGS: [number, number, number, number, number][] = [
  [2.22, -0.02, 1.0, 0.72, 0.03],
  [1.18, -0.16, 0.86, 0.58, -0.04],
  [2.38, 0.96, 0.68, 0.58, 0.05],
  [1.52, 0.62, 0.66, 0.5, 0.02],
  [1.8, 2.0, 0.7, 0.46, -0.04],
  [0.98, 2.06, 0.72, 0.48, 0.03],
  [-0.48, 2.04, 0.78, 0.44, -0.02],
  [-1.0, 1.42, 0.5, 0.5, 0.05],
];
// the walk to the seat, from the terrace's open right edge
const PATH: [number, number, number, number][] = [
  [2.5, 1.32, 0.12, 0.86],
  [2.08, 1.36, -0.1, 0.8],
];

function buildSanctuary(): Record<SKey, THREE.BufferGeometry> {
  const parts: PartsBag<SKey> = { stone: [], soil: [], bronze: [], gravel: [] };
  const push = (key: SKey, g: THREE.BufferGeometry) => parts[key].push(g);

  // the terrace platform + plinth + footing (the edge that was CUT, not hung)
  const platform = new RoundedBoxGeometry(3.7, 0.16, 2.7, 2, 0.03);
  scaleUV(platform, 1.9);
  platform.translate(0.8, 0.02, 0.9);
  push("stone", platform);
  const plinth = new RoundedBoxGeometry(3.42, 0.34, 2.44, 2, 0.02);
  scaleUV(plinth, 1.6);
  plinth.translate(0.8, -0.19, 0.9);
  push("stone", plinth);
  const footing = new THREE.BoxGeometry(3.0, 0.3, 2.1);
  footing.translate(0.8, -0.46, 0.9);
  push("soil", footing);
  // the raked gravel bed between the flagstones (UVs 0..1 — the texture
  // repeat sets the groove pitch)
  const bed = new THREE.BoxGeometry(3.62, 0.014, 2.62);
  bed.translate(0.8, PLATFORM_TOP + 0.007, 0.9);
  push("gravel", bed);
  for (const [x, z, w, d, rot] of FLAGS) {
    const g = new RoundedBoxGeometry(w, 0.034, d, 1, 0.012);
    g.rotateY(rot);
    scaleUV(g, 1.6);
    g.translate(x, PLATFORM_TOP + 0.031, z);
    push("stone", g);
  }
  for (const [x, z, rot, s] of PATH) {
    const g = new RoundedBoxGeometry(0.44 * s, 0.04, 0.32 * s, 1, 0.012);
    g.rotateY(rot);
    scaleUV(g, 1.6);
    g.translate(x, GROUND + 0.008, z);
    push("stone", g);
  }
  // front retaining lip
  const lip = new THREE.BoxGeometry(3.5, 0.1, 0.1);
  scaleUV(lip, 1.6);
  lip.translate(0.8, PLATFORM_TOP - 0.01, 2.24);
  push("stone", lip);

  // WATER — recessed basin + coping
  const basin = new THREE.BoxGeometry(POOL.w + 0.1, 0.08, POOL.d + 0.1);
  basin.translate(POOL.x, PLATFORM_TOP - 0.02, POOL.z);
  push("soil", basin);
  const cope = (w: number, d: number, x: number, z: number) => {
    const g = new THREE.BoxGeometry(w, 0.05, d);
    scaleUV(g, 1.6);
    g.translate(x, GROUND + 0.004, z);
    push("stone", g);
  };
  cope(POOL.w + 0.2, 0.08, POOL.x, POOL.z - POOL.d / 2 - 0.04);
  cope(POOL.w + 0.2, 0.08, POOL.x, POOL.z + POOL.d / 2 + 0.04);
  cope(0.08, POOL.d, POOL.x - POOL.w / 2 - 0.04, POOL.z);
  cope(0.08, POOL.d, POOL.x + POOL.w / 2 + 0.04, POOL.z);

  // FIRE — a stone bowl on a short pedestal
  const pedestal = new THREE.CylinderGeometry(0.07, 0.09, 0.16, 20);
  scaleUV(pedestal, 1.4);
  pedestal.translate(FIRE.x, GROUND + 0.08, FIRE.z);
  push("stone", pedestal);
  const bowl = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0),
      new THREE.Vector2(0.1, 0.005),
      new THREE.Vector2(0.17, 0.05),
      new THREE.Vector2(0.2, 0.11),
      new THREE.Vector2(0.185, 0.115),
      new THREE.Vector2(0.15, 0.07),
      new THREE.Vector2(0.0, 0.06),
    ],
    32,
  );
  scaleUV(bowl, 1.4);
  bowl.translate(FIRE.x, GROUND + 0.16, FIRE.z);
  push("stone", bowl);

  // SPACE — the standing ring on its plinth block
  const ring = new THREE.TorusGeometry(RING.r, RING.tube, 20, 72);
  scaleUV(ring, 1.4);
  ring.translate(RING.x, GROUND + 0.06 + RING.r + RING.tube, RING.z);
  push("stone", ring);
  const ringBase = new RoundedBoxGeometry(0.34, 0.07, 0.16, 1, 0.015);
  scaleUV(ringBase, 1.6);
  ringBase.translate(RING.x, GROUND + 0.035, RING.z);
  push("stone", ringBase);

  // the SEAT — a flat river stone facing the water (the cushion is cloth)
  const seat = new THREE.CylinderGeometry(0.21, 0.23, 0.05, 28);
  scaleUV(seat, 1.4);
  seat.translate(SEAT.x, GROUND + 0.025, SEAT.z);
  push("stone", seat);

  // AIR — the flag pole (the flag line is its own mesh)
  const pole = new THREE.CylinderGeometry(0.012, 0.016, POLE.h, 10);
  pole.translate(POLE.x, GROUND + POLE.h / 2, POLE.z);
  push("bronze", pole);
  const poleFoot = new THREE.CylinderGeometry(0.05, 0.06, 0.04, 14);
  poleFoot.translate(POLE.x, GROUND + 0.02, POLE.z);
  push("bronze", poleFoot);

  return collectParts(parts);
}

// the flag line: a sagging catenary from the peak's right shoulder to the
// pole top — LOW on purpose: it runs under the dial
const LINE_A = new THREE.Vector3(PEAK.x + 0.32, GROUND - 0.12 + PEAK.h * 0.66, PEAK.z + 0.05);
const LINE_B = new THREE.Vector3(POLE.x, GROUND + POLE.h, POLE.z);
const linePoint = (t: number, out = new THREE.Vector3()) => {
  out.lerpVectors(LINE_A, LINE_B, t);
  out.y -= Math.sin(Math.PI * t) * 0.16; // the sag
  return out;
};

// waterfall: streaks scroll DOWN (a feature at noise coord c sits at
// y = (c - 2.2t)/3 — it falls), clamped under the Bloom threshold
const FALL_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const FALL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uK;
  uniform float uNight;
  varying vec2 vUv;
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  void main() {
    float streak = vnoise(vec2(vUv.x * 14.0, vUv.y * 3.0 + uTime * 2.2));
    streak = smoothstep(0.32, 0.86, streak);
    float edge = smoothstep(0.0, 0.3, vUv.x) * (1.0 - smoothstep(0.7, 1.0, vUv.x));
    float top = 1.0 - smoothstep(0.9, 1.0, vUv.y);
    vec3 col = mix(vec3(0.42, 0.52, 0.62), vec3(0.72, 0.78, 0.84), streak);
    col *= 0.78 + 0.18 * uNight;
    gl_FragColor = vec4(min(col, vec3(0.72)), (0.22 + 0.62 * streak) * edge * top * uK);
  }
`;
// the flame: a noise-licked teardrop, base at the bottom of its quad. The
// sanctuary's ONE designated bright (×2.2, toneMapped false). Every division
// is guarded and every pow base clamped — one NaN pixel blacks Bloom.
const FLAME_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uK;
  varying vec2 vUv;
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  void main() {
    float h = vUv.y;
    float n = vnoise(vec2(vUv.x * 4.0, h * 3.0 - uTime * 3.2));
    float sway = sin(uTime * 6.3 + h * 5.0) * 0.045 * h;
    float w = 0.34 * (1.0 - h) * (0.62 + 0.38 * n) + 0.015;
    float d = abs(vUv.x - 0.5 - sway) / max(w, 0.001);
    float body = (1.0 - smoothstep(0.55, 1.0, d))
      * (1.0 - smoothstep(0.5 + 0.25 * n, 1.0, h))
      * smoothstep(0.0, 0.1, h);
    float coreK = clamp((1.0 - d) * (1.0 - h * 1.3), 0.0, 1.0);
    vec3 col = mix(vec3(1.0, 0.42, 0.1), vec3(1.0, 0.86, 0.58), coreK);
    gl_FragColor = vec4(col * 2.2 * body * uK, body * uK);
  }
`;

const ELEMENT_KEYS: ElementKey[] = ["earth", "water", "fire", "air", "space"];

export function GroundsScene() {
  const world = useWorld();
  const weather = useWeather();
  const full = world.tier === "full";

  const group = useRef<THREE.Group>(null);
  const flags = useRef<THREE.InstancedMesh>(null);
  const lamps = useRef<THREE.InstancedMesh>(null);
  const lampGlows = useRef<THREE.InstancedMesh>(null);
  const mist = useRef<THREE.InstancedMesh>(null);
  const flame = useRef<THREE.Mesh>(null);
  const fireGlow = useRef<THREE.Mesh>(null);
  const fireLight = useRef<THREE.PointLight>(null);
  const uplight = useRef<THREE.SpotLight>(null);
  const waterMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const sheenMat = useRef<THREE.MeshBasicMaterial>(null);
  const fallMat = useRef<THREE.ShaderMaterial>(null);
  const flameMat = useRef<THREE.ShaderMaterial>(null);
  const fireGlowMat = useRef<THREE.MeshBasicMaterial>(null);
  const sprayMat = useRef<THREE.MeshBasicMaterial>(null);
  const lampGlowMat = useRef<THREE.MeshBasicMaterial>(null);
  const mistMat = useRef<THREE.MeshBasicMaterial>(null);
  // shader handle captured by onBeforeCompile (frame writes go through refs —
  // the react-hooks immutability rule forbids mutating memo-derived objects)
  const flagShader = useRef<{ uniforms: Record<string, { value: number }> } | null>(null);
  const k = useRef(0);

  const geos = useMemo(() => buildSanctuary(), []);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);
  const earthGeo = useMemo(() => buildEarth(), []);
  useEffect(() => () => earthGeo.dispose(), [earthGeo]);
  const lineGeo = useMemo(() => {
    const pts = Array.from({ length: 24 }, (_, i) => linePoint(i / 23));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.0045, 5, false);
  }, []);
  useEffect(() => () => lineGeo.dispose(), [lineGeo]);
  // a flag hangs from its top edge (origin on the line), segmented so the
  // vertex shader can ripple it
  const flagGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.1, 0.13, 4, 4);
    g.translate(0, -0.065, 0);
    return g;
  }, []);
  useEffect(() => () => flagGeo.dispose(), [flagGeo]);
  const lampGeo = useMemo(() => {
    const g = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0),
        new THREE.Vector2(0.03, 0.002),
        new THREE.Vector2(0.045, 0.018),
        new THREE.Vector2(0.04, 0.022),
        new THREE.Vector2(0.0, 0.014),
      ],
      14,
    );
    return g;
  }, []);
  useEffect(() => () => lampGeo.dispose(), [lampGeo]);

  const glow = useMemo(() => glowTexture(), []);
  useEffect(() => () => glow.dispose(), [glow]);
  const cloud = useMemo(() => cloudTexture(), []);
  useEffect(() => () => cloud.dispose(), [cloud]);
  const waterNormal = useMemo(() => waterNormalTexture(), []);
  useEffect(() => () => waterNormal.dispose(), [waterNormal]);
  const raked = useMemo(() => rakedTexture(), []);
  useEffect(() => () => raked.dispose(), [raked]);

  // shared CC0 sets (drei-cached with HomeScene — dispose materials only,
  // never these textures, or the villa loses its maps)
  const pbr = useCompressedTexture(SANCTUARY_TEXTURES);
  const smats = useMemo(() => {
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
      // the peak + boulders: vertex colour ONLY (granite, strata, snow) — the
      // warm concrete albedo tinted the snow tan; its normal + roughness
      // still give the rock its grain
      earth: std({
        normalMap: cfg(pbr.concN),
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughnessMap: cfg(pbr.concR),
        vertexColors: true,
        roughness: 1,
        envMapIntensity: 0.28,
      }),
      soil: std({
        map: cfg(pbr.concD, true),
        normalMap: cfg(pbr.concN),
        color: "#332A20",
        roughness: 1,
        envMapIntensity: 0.08,
      }),
      // raked gravel — its own grooves double as the bump
      gravel: std({
        map: raked,
        bumpMap: raked,
        bumpScale: 0.6,
        roughness: 1,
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
    };
  }, [pbr, raked]);
  useEffect(() => () => Object.values(smats).forEach((m) => m.dispose()), [smats]);

  // the flags: cloth that ripples with the real wind, on the GPU
  const flagMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      roughness: 0.9,
      envMapIntensity: 0.2,
      dithering: true,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uWind = { value: 0.2 };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uWind;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          {
            // hang from the top edge: the free end moves most
            float hang = clamp(-position.y / 0.13, 0.0, 1.0);
            float ph = instanceMatrix[3].x * 9.0 + instanceMatrix[3].z * 5.0;
            float sp = 2.4 + uWind * 5.0;
            transformed.z += sin(uTime * sp + ph + position.x * 28.0) * (0.012 + 0.03 * uWind) * hang;
            transformed.x += sin(uTime * sp * 0.7 + ph) * 0.012 * uWind * hang;
          }`,
        );
      flagShader.current = shader as unknown as { uniforms: Record<string, { value: number }> };
    };
    return m;
  }, []);
  useEffect(() => () => flagMat.dispose(), [flagMat]);

  const fallUniforms = useMemo(() => ({ uTime: { value: 0 }, uK: { value: 0 }, uNight: { value: 0 } }), []);
  const flameUniforms = useMemo(() => ({ uTime: { value: 0 }, uK: { value: 0 } }), []);

  // the flag line's instance layout + the five colours (static)
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    const m = flags.current;
    if (!m) return;
    const p = new THREE.Vector3();
    const q = new THREE.Vector3();
    const c = new THREE.Color();
    for (let i = 0; i < FLAG_COUNT; i++) {
      const t = 0.06 + (i / (FLAG_COUNT - 1)) * 0.88;
      linePoint(t, p);
      linePoint(t + 0.01, q);
      dummy.position.copy(p);
      // face the camera side; tilt along the line's slope
      dummy.rotation.set(0, 0, Math.atan2(q.y - p.y, q.x - p.x) * 0.5);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, c.set(FLAG_COLORS[i % FLAG_COLORS.length]));
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [dummy]);

  // the butter lamps: exactly min(visits, 14), drifting slowly on the pool
  const lampCount = Math.min(visitCount(), MAX_LAMPS);
  const lampSeeds = useMemo(() => {
    const rand = mulberry32(73);
    return Array.from({ length: MAX_LAMPS }, () => [rand(), rand(), rand()] as const);
  }, []);
  const mistSeeds = useMemo(() => {
    const rand = mulberry32(41);
    return Array.from({ length: MIST_COUNT }, () => rand());
  }, []);

  const size = useThree((s) => s.size);
  const viewport = useThree((s) => s.viewport);
  const layout = useMemo(() => {
    const zk = (CAMERA_Z - 2) / CAMERA_Z;
    const halfH = (viewport.height / 2) * zk;
    const halfW = (viewport.width / 2) * zk;
    const desktop = size.width >= 1180;
    return {
      on: size.width >= 1180,
      halfW,
      // `viewport` is in WORLD units, so scale/baseY are the same at every
      // size; the x comes from the measured ThoughtCard edge (SANCTUARY_SLOT)
      scale: halfH / (desktop ? 6.3 : 6.0),
      x: desktop ? -halfW * 0.2 : -halfW * 0.24,
      baseY: -halfH * 0.79,
    };
  }, [viewport.height, viewport.width, size.width]);

  // the peak's uplight aims at its face from the front-right
  const uplightTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(PEAK.x + 0.05, GROUND + 0.95, PEAK.z);
    return o;
  }, []);

  const scratch = useMemo(() => new THREE.Vector3(), []);
  const anchorsLocal = useMemo(
    (): Record<ElementKey, THREE.Vector3> => ({
      earth: new THREE.Vector3(PEAK.x, GROUND + PEAK.h * 0.72, PEAK.z + 0.2),
      water: new THREE.Vector3(POOL.x - 0.1, GROUND + 0.02, POOL.z + 0.05),
      fire: new THREE.Vector3(FIRE.x, GROUND + 0.42, FIRE.z),
      air: linePoint(0.55),
      space: new THREE.Vector3(RING.x, GROUND + 0.06 + RING.r + RING.tube, RING.z),
    }),
    [],
  );

  useFrame((state, d) => {
    const g = group.current;
    if (!g) return;
    const heroP = world.progress.hero.get();
    const active = layout.on && world.gatePhase !== "pending" && heroP > 0.05;
    const target = active ? 1 : 0;
    k.current = THREE.MathUtils.damp(k.current, target, target < k.current ? 3.5 : 1.1, d);
    const on = k.current > 0.02;
    g.visible = on;
    if (!on) {
      clearElementAnchors();
      return;
    }
    const kk = k.current;
    const t = state.clock.elapsedTime;
    const night = effNight(weather.isNight ? 1 : 0);
    const wind = WIND[weather.condition] ?? 0.2;
    const cam = state.camera;

    // the terrace's left edge (local x −1.05) lands just past the card
    const slot = SANCTUARY_SLOT.left;
    const x = slot > 0
      ? (((slot + 18) / size.width) * 2 - 1) * layout.halfW + 1.05 * layout.scale
      : layout.x;
    g.position.set(x, layout.baseY + (1 - kk) * -4.0, 2);
    g.scale.setScalar(layout.scale * (0.97 + 0.03 * kk));

    // AIR — the flags take the sky's wind (GPU)
    if (flagShader.current) {
      flagShader.current.uniforms.uTime.value = t;
      flagShader.current.uniforms.uWind.value = wind;
    }

    // WATER — the surface drifts, the fall streams
    const wm = waterMatRef.current;
    if (wm?.normalMap) {
      wm.normalMap.offset.x += d * 0.008;
      wm.normalMap.offset.y += d * (0.005 + 0.004 * wind);
    }
    if (sheenMat.current) sheenMat.current.opacity = kk * (0.07 + night * 0.15);
    if (fallMat.current) {
      fallMat.current.uniforms.uTime.value = t;
      fallMat.current.uniforms.uK.value = kk;
      fallMat.current.uniforms.uNight.value = night;
    }
    if (sprayMat.current) sprayMat.current.opacity = kk * (0.2 + 0.05 * Math.sin(t * 2.1));

    // FIRE — the flame faces you, breathes, and lights the stone
    const flick = 0.82 + 0.12 * Math.sin(t * 11.3) * Math.sin(t * 7.1 + 1.2) + 0.06 * Math.sin(t * 23.0);
    if (flame.current) {
      flame.current.quaternion.copy(cam.quaternion);
      flame.current.scale.set(1, 0.92 + 0.12 * flick, 1);
    }
    if (flameMat.current) {
      flameMat.current.uniforms.uTime.value = t;
      flameMat.current.uniforms.uK.value = kk;
    }
    if (fireGlow.current) fireGlow.current.quaternion.copy(cam.quaternion);
    if (fireGlowMat.current) fireGlowMat.current.opacity = kk * (0.22 + 0.3 * night) * flick;
    if (fireLight.current) fireLight.current.intensity = kk * (0.35 + 0.55 * night) * flick;
    if (uplight.current) uplight.current.intensity = night * 1.5 * kk;

    // the visitor's lamps drift on the still water, each flame facing you
    const lm = lamps.current;
    const lg = lampGlows.current;
    if (lm && lg) {
      for (let i = 0; i < lampCount; i++) {
        const [a, b, c] = lampSeeds[i];
        const x = POOL.x + (a - 0.5) * (POOL.w - 0.24) + Math.sin(t * (0.05 + c * 0.05) + a * 9) * 0.05;
        const z = POOL.z + (b - 0.5) * (POOL.d - 0.2) + Math.cos(t * (0.04 + a * 0.05) + b * 7) * 0.035;
        const y = PLATFORM_TOP + 0.02 + Math.sin(t * 0.9 + c * 6) * 0.003;
        dummy.position.set(x, y, z);
        dummy.quaternion.identity();
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        lm.setMatrixAt(i, dummy.matrix);
        dummy.position.set(x, y + 0.05, z);
        dummy.quaternion.copy(cam.quaternion);
        dummy.scale.setScalar(0.085 * (0.85 + 0.15 * Math.sin(t * (6 + c * 3) + a * 10)));
        dummy.updateMatrix();
        lg.setMatrixAt(i, dummy.matrix);
      }
      lm.count = lg.count = lampCount;
      lm.instanceMatrix.needsUpdate = true;
      lg.instanceMatrix.needsUpdate = true;
    }
    if (lampGlowMat.current) lampGlowMat.current.opacity = kk * (0.35 + 0.55 * night);

    // mist wisps round the peak's waist — the air you can see
    const ms = mist.current;
    if (ms) {
      for (let i = 0; i < MIST_COUNT; i++) {
        const s = mistSeeds[i];
        const cyc = (t * (0.012 + s * 0.01) + s) % 1;
        dummy.position.set(-1.1 + cyc * 1.7, GROUND + 0.45 + s * 0.5 + Math.sin(t * 0.2 + s * 9) * 0.06, 0.55 + s * 0.4);
        dummy.quaternion.copy(cam.quaternion);
        dummy.scale.setScalar((0.55 + s * 0.35) * Math.sin(Math.PI * cyc));
        dummy.updateMatrix();
        ms.setMatrixAt(i, dummy.matrix);
      }
      ms.instanceMatrix.needsUpdate = true;
    }
    if (mistMat.current) mistMat.current.opacity = kk * (0.12 + 0.08 * wind);

    // the five elements' anchors for Hero's hover chips
    g.updateMatrixWorld();
    const halfWpx = size.width / 2;
    const halfHpx = size.height / 2;
    for (const key of ELEMENT_KEYS) {
      scratch.copy(anchorsLocal[key]);
      g.localToWorld(scratch);
      scratch.project(cam);
      writeElementAnchor(key, {
        x: (scratch.x + 1) * halfWpx,
        y: (1 - scratch.y) * halfHpx,
        vis: kk,
        size: 54,
      });
    }
  });

  return (
    <group ref={group} visible={false} userData={WARM}>
      {/* the sanctuary's own shadow caster (v14's lesson: receiveShadow is
          inert until something casts) */}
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
      {/* the light COUNT is unchanged from the garden (2 points + 1 spot):
          one point lives in the fire, one over the lamps on the water, the
          spot uplights the peak */}
      {full && (
        <>
          <pointLight ref={fireLight} position={[FIRE.x, GROUND + 0.42, FIRE.z]} intensity={0} distance={1.6} decay={2} color="#F2A65A" />
          <pointLight position={[POOL.x, GROUND + 0.3, POOL.z + 0.1]} intensity={0.32} distance={1.2} decay={2} color="#E9C27E" />
          <spotLight
            ref={uplight}
            position={[PEAK.x + 0.35, GROUND + 0.05, PEAK.z + 1.1]}
            target={uplightTarget}
            angle={0.6}
            penumbra={0.85}
            distance={3.4}
            decay={1.6}
            intensity={0}
            color="#E8C9A8"
          />
        </>
      )}
      <primitive object={uplightTarget} />
      {/* soft contact pool — radial falloff, never a hard disc */}
      <mesh position={[0.8, -0.12, 0.9]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.4, 4.6]} />
        <meshBasicMaterial color="#0d0a08" alphaMap={glow} transparent opacity={0.42} depthWrite={false} />
      </mesh>
      <mesh geometry={geos.stone} material={smats.stone} receiveShadow castShadow />
      <mesh geometry={geos.soil} material={smats.soil} receiveShadow />
      <mesh geometry={geos.gravel} material={smats.gravel} receiveShadow />
      <mesh geometry={geos.bronze} material={smats.bronze} castShadow />
      {/* EARTH — the peak, the ledge, the boulders */}
      <mesh geometry={earthGeo} material={smats.earth} castShadow receiveShadow />

      {/* WATER — still, dark, alive (env + scrolled normals, never a
          reflector pass) */}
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
          emissive="#0A1220"
          emissiveIntensity={0.55}
        />
      </mesh>
      <mesh position={[POOL.x, PLATFORM_TOP + 0.021, POOL.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[POOL.w - 0.04, POOL.d - 0.04]} />
        <meshBasicMaterial
          ref={sheenMat}
          map={glow}
          color={new THREE.Color("#8FA3C8").multiplyScalar(0.8)}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {/* the fall — off the ledge into the pool; it STANDS (vertical quads
          read at this camera; flat ones foreshorten to nothing — v19b) */}
      <mesh position={[FALL.x, (FALL.top + PLATFORM_TOP + 0.018) / 2, FALL.z]}>
        <planeGeometry args={[FALL.w, FALL.top - PLATFORM_TOP - 0.018]} />
        <shaderMaterial
          ref={fallMat}
          vertexShader={FALL_VERT}
          fragmentShader={FALL_FRAG}
          uniforms={fallUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>
      {/* spray where it lands */}
      <mesh position={[FALL.x, PLATFORM_TOP + 0.07, FALL.z + 0.02]}>
        <planeGeometry args={[0.3, 0.14]} />
        <meshBasicMaterial ref={sprayMat} map={cloud} color="#C9D3DE" transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* the visitor's lamps — one per visit, never padded */}
      <instancedMesh ref={lamps} args={[undefined, undefined, MAX_LAMPS]} geometry={lampGeo} frustumCulled={false} castShadow={false}>
        <meshStandardMaterial color="#7A4A2C" roughness={0.85} envMapIntensity={0.2} />
      </instancedMesh>
      <instancedMesh ref={lampGlows} args={[undefined, undefined, MAX_LAMPS]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          ref={lampGlowMat}
          map={glow}
          color={new THREE.Color("#F2B866").multiplyScalar(1.4)}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>

      {/* FIRE — the bowl's flame + its glow on the night */}
      <mesh ref={fireGlow} position={[FIRE.x, GROUND + 0.4, FIRE.z]}>
        <planeGeometry args={[0.7, 0.7]} />
        <meshBasicMaterial
          ref={fireGlowMat}
          map={glow}
          color={new THREE.Color("#F29A4A").multiplyScalar(0.9)}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {/* the flame's base sits on the bowl's rim (GROUND + 0.275) */}
      <group position={[FIRE.x, GROUND + 0.26, FIRE.z]}>
        <mesh ref={flame} position={[0, 0.15, 0]}>
          <planeGeometry args={[0.2, 0.3]} />
          <shaderMaterial
            ref={flameMat}
            vertexShader={FALL_VERT}
            fragmentShader={FLAME_FRAG}
            uniforms={flameUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* AIR — the line and its five colours on the real wind */}
      <mesh geometry={lineGeo}>
        <meshStandardMaterial color="#3A3126" roughness={0.9} />
      </mesh>
      <instancedMesh ref={flags} args={[undefined, undefined, FLAG_COUNT]} geometry={flagGeo} material={flagMat} frustumCulled={false} castShadow />
      <instancedMesh ref={mist} args={[undefined, undefined, MIST_COUNT]} frustumCulled={false}>
        <planeGeometry args={[1, 0.55]} />
        <meshBasicMaterial ref={mistMat} map={cloud} color="#B8C2D0" transparent opacity={0} depthWrite={false} dithering />
      </instancedMesh>

      {/* the cushion on the seat — cloth, facing the water */}
      <mesh position={[SEAT.x, GROUND + 0.085, SEAT.z]} scale={[1, 0.42, 1]} castShadow>
        <sphereGeometry args={[0.15, 24, 16]} />
        <meshStandardMaterial color="#6E2A20" roughness={0.95} envMapIntensity={0.15} />
      </mesh>
    </group>
  );
}
