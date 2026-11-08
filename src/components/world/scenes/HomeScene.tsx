"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useWorld } from "../WorldProvider";
import { useCompressedTexture } from "../assetPipeline";
import { CAMERA_Z, localMinutes, mulberry32 } from "../constants";
import { cloudTexture } from "../GateField";
import {
  HOME_HOVER,
  HOME_DIVE,
  HOME_KNOCK,
  HOME_OPEN,
  HOME_STAGE,
  clearHomeDive,
  clearAnchors,
  writeAnchor as bridgeAnchor,
  writeHomeOpenProgress,
} from "../homeBridge";
import { effMinutes, effNight } from "../sunScrub";
import { fieldPulse } from "../fieldBridge";
import {
  buildHouseGeometries,
  HOUSE_DIMS,
  HOUSE_LEVELS,
  HOUSE_MAT_KEYS,
  LIFT,
  ROOM_VOLUMES,
  WIN_LEVEL,
  WINDOWS,
  BAYS,
  FINS,
  ROOF_EDGE,
  DOOR_POS,
  DOOR_PIVOT,
  DOOR_SIZE,
  DOORWAY_POS,
  DOOR_LEAF_X,
  SEAM_POS,
  SEAM_SIZE,
  buildDoorHardware,
  STRIP_POS,
  VANE_POS,
  type HouseLevel,
  type HouseMatKey,
} from "./houseGeometry";
import { useWeather } from "@/lib/useWeather";
import { useLiveStatus } from "@/lib/useLiveStatus";
import { glowTexture } from "./SkyScene";
import type { RoomHash } from "@/types";

/**
 * The home scene (v7 little house → v8 cottage → 2026-07-23 v9 MODERN GLASS
 * VILLA — owner: "why cottage look for new modern building??"): the "home on
 * the internet" as a modern estate. Hand-modeled in houseGeometry.ts (merged
 * per material, nobody else's model) standing on the cloud hearth. HomeScene
 * owns everything live — seven floor-to-ceiling glass panes, one per room,
 * lit with each room's silk through the window-light shader (uGrid mullions);
 * real Dallas weather falls on it; real night turns the glass up; the rooftop
 * wind element turns with the real wind; the entry light strip glows; the
 * work pane burns brighter while the builder's Notion status is fresh; a
 * returning visitor finds a light left on in the room they visited last.
 * Drag orbits it (houseSpin); clicking a pane dives through its light into
 * the room; knocking (HOME_KNOCK, driven by Hero.tsx) swings the pivot door
 * open, floods the doorway — and OPENS THE HOUSE (v34, HOME_OPEN, the
 * teardown view): the four levels lift apart, the walls go to x-ray glass and
 * every room lights up inside as the volume its pane has always painted. The
 * glass shaders + dark backing planes CREATE the openings on the facade.
 */

// room silk (mirrors --door-* / ROOMS silkGlow — change both) warmed toward
// the key light and lifted ×2.35: the designated Bloom brights (threshold 0.8)
const SILK: Record<RoomHash, string> = {
  about: "#342316",
  journey: "#202A45",
  mind: "#1D130C",
  writing: "#3C2B15",
  thoughts: "#2B1C28",
  work: "#302214",
  links: "#2B1F13",
};
const KEYLIGHT = new THREE.Color("#E9C27E");
// v19 practical-light variation — real buildings never show two identical
// windows. Per room: k = brightness (work/about are the hero brights, the
// rest sit at or under the Bloom threshold), temp = pull toward lamp gold
// (journey stays cool indigo — the traveler's room; mind is dim meditation
// amber).
const WARMTH: Record<RoomHash, { k: number; temp: number }> = {
  work: { k: 1.1, temp: 0.42 },
  about: { k: 1.04, temp: 0.38 },
  writing: { k: 0.9, temp: 0.5 },
  thoughts: { k: 0.76, temp: 0.3 },
  links: { k: 0.86, temp: 0.46 },
  journey: { k: 0.82, temp: 0.12 },
  mind: { k: 0.68, temp: 0.55 },
};
const windowColor = (hash: RoomHash) =>
  new THREE.Color(SILK[hash])
    .lerp(KEYLIGHT, WARMTH[hash].temp)
    .multiplyScalar(2.6 * WARMTH[hash].k);

// ── the open house (v34) ─────────────────────────────────────────────
// Each room's interior as a lit volume — the part doing the work, opened up
// (teardown). Silk-coloured, floor-weighted, fresnel-edged; every channel is
// clamped UNDER the 0.8 Bloom threshold (the panes stay the designated
// brights). pow() bases are clamped ≥ 0 — one NaN pixel blacks Bloom.
const ROOM_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vLocal;
  void main() {
    vLocal = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const ROOM_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uHalfY;
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vLocal;
  void main() {
    float rim = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vView))), 0.0, 1.0), 2.0);
    float low = 1.0 - smoothstep(-uHalfY, uHalfY, vLocal.y);
    vec3 col = min(uColor * (0.45 + 0.55 * rim + 0.4 * low), vec3(0.72));
    gl_FragColor = vec4(col, uOpacity * (0.16 + 0.55 * rim + 0.12 * low));
  }
`;
// the room volumes' silk, kept well under the panes' ×2.6
const roomColor = (hash: RoomHash) =>
  new THREE.Color(SILK[hash]).lerp(KEYLIGHT, 0.35 + WARMTH[hash].temp * 0.5).multiplyScalar(1.5);
// the ghost wall (x-ray): alpha falls to a fresnel edge as uGhost → 1, and
// the plaster cools a touch so it reads as glass, not as faded paint. three
// calls onBeforeCompile as a METHOD, so the compiled shader parks on the
// material's own userData — the frame loop reaches it through the material
// ref (no module state, no ref captured at render)
function ghostCompile(this: THREE.Material, shader: THREE.WebGLProgramParametersWithUniforms) {
    shader.uniforms.uGhost = { value: 0 };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uGhost;")
      .replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
        {
          float gr = clamp(1.0 - abs(dot(normalize(geometryNormal), geometryViewDir)), 0.0, 1.0);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.55 + vec3(0.06, 0.07, 0.09), uGhost * 0.6);
          gl_FragColor.a *= mix(1.0, 0.06 + 0.5 * pow(gr, 2.2), uGhost);
        }`,
      );
    this.userData.ghost = shader;
}

// v19 interior mapping: the vertex passes pane-LOCAL position; the fragment
// raycasts a virtual room box behind the glass (Joost van Dongen's classic),
// so orbiting the house shows real parallax — the back wall shifts against
// the frame. The camera position arrives pre-transformed into pane-local
// space (uCamLocal, written per frame on the CPU — GLSL ES 1.00 has no
// inverse()).
const WINDOW_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPosLocal;
  void main() {
    vUv = uv;
    vPosLocal = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
// room raycast → atlas back wall / gradient side walls · lamp warmth toward
// the floor · lamp-waver flicker · uGrid mullions (darken, never cut alpha).
// The atlas is warm-NEUTRAL luminance; uColor (the room's silk ×2.6) tints
// it, so the seven rooms keep their identities and the panes stay the
// designated Bloom brights.
const WINDOW_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uLit;
  uniform float uTime;
  uniform float uSeed;
  uniform float uFlick;
  uniform vec2 uGrid;
  uniform sampler2D uAtlas;
  uniform vec2 uCell;
  uniform vec3 uRoom; // half-width, half-height, depth of the virtual room
  uniform vec3 uCamLocal;
  varying vec2 vUv;
  varying vec3 vPosLocal;

  vec3 room() {
    vec3 ro = vPosLocal;
    vec3 rd = normalize(vPosLocal - uCamLocal);
    // looking at the glass from behind (orbited past 90°): flat glow
    if (rd.z > -0.02) return vec3(0.42);
    float hw = uRoom.x, hh = uRoom.y, dep = uRoom.z;
    float tx = ((rd.x > 0.0 ? hw : -hw) - ro.x) / rd.x;
    float ty = ((rd.y > 0.0 ? hh : -hh) - ro.y) / rd.y;
    float tz = (-dep - ro.z) / rd.z;
    float t = min(min(tx, ty), tz);
    vec3 hit = ro + rd * t;
    float depthK = clamp(-hit.z / dep, 0.0, 1.0); // 0 at glass → 1 at back
    if (t == tz) {
      // back wall — the furnished atlas cell
      vec2 uv = clamp(hit.xy / vec2(hw * 2.0, hh * 2.0) + 0.5, 0.02, 0.98);
      return texture2D(uAtlas, (uCell + uv) / vec2(4.0, 2.0)).rgb;
    }
    if (t == ty) {
      // floor glows warm (the lamp lives low); ceiling stays dim
      return rd.y < 0.0
        ? vec3(0.78, 0.62, 0.42) * (0.5 + 0.45 * depthK)
        : vec3(0.30, 0.26, 0.22) * (0.65 - 0.25 * depthK);
    }
    // side walls fall off with depth
    return vec3(0.5, 0.42, 0.33) * (0.72 - 0.34 * depthK);
  }

  void main() {
    vec2 p = vUv - 0.5;
    float mask = smoothstep(0.5, 0.47, abs(p.x)) * smoothstep(0.5, 0.47, abs(p.y));
    vec3 interior = room();
    float lamp = 1.18 - 0.34 * vUv.y; // rooms glow warmer near the floor
    float f = sin(uTime * (1.1 + uSeed) + uSeed * 17.0) * sin(uTime * 3.3 + uSeed * 31.0);
    float flick = 1.0 + uFlick * (0.55 * f + 0.45 * sin(uTime * 0.6 + uSeed * 5.0));
    vec2 cell = fract(vUv * uGrid);
    vec2 dEdge = min(cell, 1.0 - cell) / uGrid; // distance in pane units
    float dLine = min(dEdge.x, dEdge.y);
    float bars = smoothstep(0.026, 0.011, dLine);
    vec3 col = uColor * (0.05 + uLit * (0.16 + 0.85 * interior * lamp) * flick);
    col *= 1.0 - bars * 0.7;
    gl_FragColor = vec4(col, mask * 0.92);
  }
`;

// ── the interior atlas (v19) ─────────────────────────────────────────
// One 4×2 grid of painted rooms — the cloudTexture/foliageTexture pattern:
// procedural canvas, zero bytes shipped, no license risk. Cells are drawn in
// warm-neutral luminance (the shader multiplies by each room's silk), with
// per-room furniture: shelves, a desk, a sofa back, curtains or blinds, a
// pendant lamp. Order matches WINDOWS.
export function interiorTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const CW = 256;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const rand = mulberry32(7);

  for (let i = 0; i < 8; i++) {
    const cx = (i % 4) * CW;
    const cy = Math.floor(i / 4) * CW;
    ctx.save();
    ctx.translate(cx, cy);
    // back wall: warm gradient, brighter low (lamp light pools at the floor)
    const g = ctx.createLinearGradient(0, 0, 0, CW);
    g.addColorStop(0, "#4a4038");
    g.addColorStop(0.62, "#6e5c48");
    g.addColorStop(1, "#93795a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CW, CW);

    // a soft pendant-lamp pool on the wall
    const lx = 60 + rand() * 140;
    const lg = ctx.createRadialGradient(lx, 68, 4, lx, 68, 78);
    lg.addColorStop(0, "rgba(255,226,170,0.55)");
    lg.addColorStop(1, "rgba(255,226,170,0)");
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, CW, CW);

    // furniture silhouettes (dark, soft-edged)
    ctx.fillStyle = "rgba(24,18,14,0.78)";
    const sofaH = 46 + rand() * 20;
    ctx.fillRect(14 + rand() * 30, CW - sofaH, 120 + rand() * 70, sofaH); // sofa/desk mass
    // a shelf with books
    const shY = 78 + rand() * 60;
    ctx.fillRect(150, shY, 92, 6);
    for (let b = 0; b < 9; b++) {
      const bw = 5 + rand() * 6;
      const bh = 16 + rand() * 12;
      ctx.fillStyle = `rgba(${30 + rand() * 60},${22 + rand() * 40},${18 + rand() * 30},0.85)`;
      ctx.fillRect(154 + b * 9.6, shY - bh, bw, bh);
    }
    ctx.fillStyle = "rgba(24,18,14,0.78)";
    // curtains (even cells) or blinds (odd cells) at the window edges
    if (i % 2 === 0) {
      const cg = ctx.createLinearGradient(0, 0, 26, 0);
      cg.addColorStop(0, "rgba(40,30,24,0.9)");
      cg.addColorStop(1, "rgba(40,30,24,0)");
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, 26, CW);
      ctx.save();
      ctx.translate(CW, 0);
      ctx.scale(-1, 1);
      ctx.fillRect(0, 0, 26, CW);
      ctx.restore();
    } else {
      ctx.fillStyle = "rgba(30,24,18,0.28)";
      for (let s = 0; s < 12; s++) ctx.fillRect(0, 8 + s * 12, CW, 4);
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}

// smoke wind per sky (also sways the ground bank + the grounds' tree)
export const WIND: Record<string, number> = {
  Clear: 0.12,
  Clouds: 0.35,
  Fog: 0.05,
  Drizzle: 0.5,
  Rain: 0.7,
  Snow: 0.25,
  Thunderstorm: 0.95,
};

// the rim light's two moods (lerped by the night factor)
const RIM_DAY = new THREE.Color("#E8C9A8");
const RIM_NIGHT = new THREE.Color("#AEB9D6");

// v13 — the shore, not a cloud bank. The warm painted palette went with
// HeroClouds: once the ground turned cool these read as orange weather
// pasted on a night field. Same instancing, same wind sway, same bedding
// (this skirt — NOT the deleted HeroClouds — is what keeps the villa from
// floating; verified by hiding each in turn); only the substance changed.
// Cool and dark so it reads as the field condensing where it meets the
// ground. Keep every channel well under Bloom's 0.8.
const BANK_PALETTE = ["#3A4358", "#2E3648", "#4A5570", "#252C3C", "#404B63"];
// [x, y, scale, z] house-local — the shore the house stands in
const BANK: [number, number, number, number][] = [
  [-3.3, -0.15, 1.8, 1.0],
  [-1.8, -0.35, 1.9, 1.3],
  [-0.75, -0.2, 2.0, 0.9],
  [0.35, -0.38, 1.8, 0.5],
  [1.6, -0.22, 1.7, 0.6],
  [3.0, -0.12, 1.6, 1.1],
  [-1.25, -0.04, 0.7, 1.55],
  [0.95, -0.05, 0.7, 0.55],
  [2.2, -0.3, 1.1, 0.85],
  [-2.6, -0.35, 1.05, 1.1],
];
const FLY_COUNT = 12;
// skies calm enough for fireflies (they shelter from precipitation)
const FLY_SKIES = new Set(["Clear", "Clouds", "Fog"]);

// the room the visitor entered last session — its window is already warm
// (module cache: read once per page load, before this session overwrites it)
let cachedLastRoom: string | null | undefined;
function lastRoom(): string | null {
  if (cachedLastRoom === undefined) {
    try {
      cachedLastRoom = localStorage.getItem("house-last-room");
    } catch {
      cachedLastRoom = null;
    }
  }
  return cachedLastRoom;
}

// v19 weathering: faint rain-wash streaks under the sills — buildings that
// have never seen weather read as renders. Transparent canvas, drawn dark.
function streakTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const rand = mulberry32(23);
  for (let s = 0; s < 16; s++) {
    const x = rand() * 250;
    const w = 1.5 + rand() * 4.5;
    const len = 44 + rand() * 76;
    const g = ctx.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, `rgba(22,16,11,${0.3 + rand() * 0.3})`);
    g.addColorStop(1, "rgba(22,16,11,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, len);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// light-spill pools on the ground under the two hero panes + the entry —
// positions in house-local units, sized to each source
const SPILLS: { x: number; z: number; w: number }[] = [
  { x: -1.35, z: 1.32, w: 1.35 }, // work
  { x: -0.45, z: 1.32, w: 1.35 }, // about
  { x: 1.2, z: 1.42, w: 1.0 }, // the entry strip + seam
];

// Keep the record stable. Drei keys its texture cache by URL, but its record
// form also memoizes against this object identity.
const HOUSE_TEXTURES = {
  wallD: "/textures/beige_wall_001_diff_1k.jpg",
  wallN: "/textures/beige_wall_001_nor_gl_1k.jpg",
  wallR: "/textures/beige_wall_001_rough_1k.jpg",
  wallA: "/textures/beige_wall_001_ao_1k.jpg",
  concD: "/textures/concrete_floor_worn_02_diff_1k.jpg",
  concN: "/textures/concrete_floor_worn_02_nor_gl_1k.jpg",
  concR: "/textures/concrete_floor_worn_02_rough_1k.jpg",
  concA: "/textures/concrete_floor_worn_02_ao_1k.jpg",
  woodD: "/textures/brown_planks_09_diff_1k.jpg",
  woodN: "/textures/brown_planks_09_nor_gl_1k.jpg",
  woodR: "/textures/brown_planks_09_rough_1k.jpg",
  woodA: "/textures/brown_planks_09_ao_1k.jpg",
  metD: "/textures/metal009_color_1k.jpg",
  metN: "/textures/metal009_nor_gl_1k.jpg",
  metR: "/textures/metal009_rough_1k.jpg",
  metM: "/textures/metal009_metal_1k.jpg",
} as const;

const smooth = (v: number, a: number, b: number) => {
  const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
// the open house unfolds bottom-up: each level starts a beat after the one
// below it (windows over the 0→1 explode value)
const LIFT_WINDOW: Record<HouseLevel, [number, number]> = {
  ground: [0, 1],
  upper: [0, 0.7],
  roof: [0.1, 0.85],
  lantern: [0.2, 1],
};

export function HomeScene() {
  const world = useWorld();
  const setWorldReady = world.setWorldReady;
  const setWorldPhase = world.setWorldPhase;
  const weather = useWeather();
  const live = useLiveStatus();
  const full = world.tier === "full"; // shadows only on the full tier

  const group = useRef<THREE.Group>(null);
  const fill = useRef<THREE.DirectionalLight>(null);
  const rim = useRef<THREE.DirectionalLight>(null);
  const bank = useRef<THREE.InstancedMesh>(null);
  const winMats = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const seamMat = useRef<THREE.MeshBasicMaterial>(null);
  const stripMat = useRef<THREE.MeshBasicMaterial>(null);
  const door = useRef<THREE.Group>(null);
  const winMeshes = useRef<(THREE.Mesh | null)[]>([]);
  const doorGlowMat = useRef<THREE.MeshBasicMaterial>(null);
  const doorK = useRef(0); // 0 = shut, 1 = swung open (the knock)
  const vane = useRef<THREE.Group>(null);
  const vaneYaw = useRef(2.4);
  // procedural geometry is ready the moment the module runs — the ref keeps
  // the rise gate's shape (the GLB era awaited its resolve here)
  const modelReady = useRef(true);
  const k = useRef(0); // 0 = below the clouds, 1 = standing
  const boot = useRef(0); // seconds since the house took the stage
  const leanK = useRef(1);
  const houseMetrics = useRef<{ midY: number; height: number } | null>(null);
  const lit = useRef<number[]>(WINDOWS.map(() => 0));

  const flies = useRef<THREE.InstancedMesh>(null);
  const flyK = useRef(0);

  // the open house (v34): one damped explode value drives the levels, the
  // ghost walls, the room volumes and the open-view stance
  const exK = useRef(0);
  // v35 the pavilion: bays (lit, no room), kinetic fins, the wing's edge
  const bayMats = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const bayMeshes = useRef<(THREE.Mesh | null)[]>([]);
  const fins = useRef<THREE.InstancedMesh>(null);
  const finAngles = useRef<Float32Array | null>(null);
  const edgeMat = useRef<THREE.MeshBasicMaterial>(null);
  const keyLight = useRef<THREE.DirectionalLight>(null);
  const levelRefs = useRef<Partial<Record<HouseLevel, THREE.Group | null>>>({});
  const wallRefs = useRef<Partial<Record<HouseLevel, THREE.Mesh | null>>>({});
  const ghostRefs = useRef<Partial<Record<HouseLevel, THREE.Mesh | null>>>({});
  const ghostMats = useRef<Partial<Record<HouseLevel, THREE.MeshStandardMaterial | null>>>({});
  const solidRefs = useRef<(THREE.Group | null)[]>([]);
  const volRefs = useRef<(THREE.Group | null)[]>([]);
  const volMats = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const edgeMats = useRef<(THREE.LineBasicMaterial | null)[]>([]);

  const geos = useMemo(() => buildHouseGeometries(), []);
  useEffect(
    () => () => {
      for (const l of HOUSE_LEVELS) for (const g of Object.values(geos[l])) g?.dispose();
    },
    [geos],
  );
  // the lit room volumes + their edge lines (blueprint crispness)
  const roomUniforms = useMemo(
    () =>
      ROOM_VOLUMES.map((v) => ({
        uColor: { value: roomColor(v.hash) },
        uOpacity: { value: 0 },
        uHalfY: { value: v.size[1] / 2 },
      })),
    [],
  );
  const roomEdges = useMemo(
    () => ROOM_VOLUMES.map((v) => new THREE.EdgesGeometry(new THREE.BoxGeometry(...v.size))),
    [],
  );
  useEffect(() => () => roomEdges.forEach((g) => g.dispose()), [roomEdges]);

  // PBR materials (v10): real CC0 texture sets over the tint palette. UVs are
  // pre-scaled per part in houseGeometry, so repeat stays 1 and the shared
  // drei texture cache is safe across scenes. Serves .ktx2 (ETC1S) when the
  // session supports it, the JPEG sources otherwise — see assetPipeline.
  const pbr = useCompressedTexture(HOUSE_TEXTURES);
  const mats = useMemo(() => {
    const cfg = (t: THREE.Texture, srgb = false) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      return t;
    };
    // AO maps ride the base UVs (three r152+: channel 0 instead of uv2)
    const ao = (t: THREE.Texture) => {
      cfg(t);
      t.channel = 0;
      return t;
    };
    // v19 micro-imperfection: a low-frequency world-space wobble on roughness
    // — uniform roughness is the #1 "this is CG" tell on plaster/concrete.
    // Low-freq on purpose (soft blotches survive mipping; noise would not).
    const vary = (m: THREE.MeshStandardMaterial) => {
      m.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vVaryPos;")
          .replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nvVaryPos = (modelMatrix * vec4(position, 1.0)).xyz;",
          );
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vVaryPos;")
          .replace(
            "#include <roughnessmap_fragment>",
            `#include <roughnessmap_fragment>
            {
              float rn = sin(vVaryPos.x * 0.35 + vVaryPos.y * 0.21) * sin(vVaryPos.z * 0.29 - vVaryPos.y * 0.4);
              roughnessFactor = clamp(roughnessFactor * (0.9 + 0.14 * rn), 0.05, 1.0);
            }`,
          );
      };
      return m;
    };
    const std = (o: THREE.MeshStandardMaterialParameters) =>
      new THREE.MeshStandardMaterial({ dithering: true, ...o });
    const m: Record<HouseMatKey | "door", THREE.MeshStandardMaterial> = {
      concrete: vary(
        std({
          map: cfg(pbr.wallD, true),
          normalMap: cfg(pbr.wallN),
          roughnessMap: cfg(pbr.wallR),
          aoMap: ao(pbr.wallA),
          aoMapIntensity: 0.85,
          color: "#D6CBB8",
          envMapIntensity: 0.24,
        }),
      ),
      concreteDark: vary(
        std({
          map: cfg(pbr.concD, true),
          normalMap: cfg(pbr.concN),
          roughnessMap: cfg(pbr.concR),
          aoMap: ao(pbr.concA),
          aoMapIntensity: 0.85,
          color: "#B2A99E",
          envMapIntensity: 0.3,
        }),
      ),
      wood: std({
        map: cfg(pbr.woodD, true),
        normalMap: cfg(pbr.woodN),
        roughnessMap: cfg(pbr.woodR),
        aoMap: ao(pbr.woodA),
        aoMapIntensity: 0.8,
        // v19 tint off pastel: near-cream multipliers washed the plank
        // contrast away (identity cream stays on the walls, not the wood)
        color: "#CDB08A",
        envMapIntensity: 0.4,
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
      deck: std({
        map: cfg(pbr.woodD, true),
        normalMap: cfg(pbr.woodN),
        roughnessMap: cfg(pbr.woodR),
        aoMap: ao(pbr.woodA),
        aoMapIntensity: 0.8,
        color: "#C4A87F",
        envMapIntensity: 0.35,
      }),
      door: std({
        map: cfg(pbr.metD, true),
        normalMap: cfg(pbr.metN),
        roughnessMap: cfg(pbr.metR),
        metalnessMap: cfg(pbr.metM),
        metalness: 1,
        color: "#5A5048",
        envMapIntensity: 1.1,
      }),
    };
    return m;
  }, [pbr]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  const doorHw = useMemo(() => buildDoorHardware(), []);
  useEffect(
    () => () => {
      Object.values(doorHw).forEach((g) => g.dispose());
    },
    [doorHw],
  );
  // real glazing: an env-reflective sheen floats over each warm shader pane
  const glassMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#DDE4EA",
        // 0.05 (was 0.07): the HDRI horizon reads crisper in the panes
        roughness: 0.05,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        transparent: true,
        // 0.13 (was 0.08): with a real sky in the env map the panes should
        // visibly mirror the dusk horizon by day
        opacity: 0.13,
        envMapIntensity: 0.9,
        depthWrite: false,
        // the balustrade infill (and an orbited pane) is seen from both sides
        side: THREE.DoubleSide,
      }),
    [],
  );
  useEffect(() => () => glassMat.dispose(), [glassMat]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const texture = useMemo(() => cloudTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);
  const atlas = useMemo(() => interiorTexture(), []);
  useEffect(() => () => atlas.dispose(), [atlas]);
  const streaks = useMemo(() => streakTexture(), []);
  useEffect(() => () => streaks.dispose(), [streaks]);
  const spillMats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const flyTexture = useMemo(() => glowTexture(), []);
  useEffect(() => () => flyTexture.dispose(), [flyTexture]);
  const flySeeds = useMemo(() => {
    const rand = mulberry32(91);
    return Array.from({ length: FLY_COUNT }, () => rand());
  }, []);
  const scratch = useMemo(
    () => ({
      v: new THREE.Vector3(),
      n: new THREE.Vector3(),
      c: new THREE.Vector3(),
      top: new THREE.Vector3(),
      cam: new THREE.Vector3(),
      q: new THREE.Quaternion(),
    }),
    [],
  );

  // bank colors (deterministic)
  const bankColors = useMemo(() => {
    const rand = mulberry32(53);
    const arr = new Float32Array(BANK.length * 3);
    const a = new THREE.Color();
    const b = new THREE.Color();
    for (let i = 0; i < BANK.length; i++) {
      a.set(BANK_PALETTE[Math.floor(rand() * BANK_PALETTE.length)]);
      a.lerp(b.set(BANK_PALETTE[Math.floor(rand() * BANK_PALETTE.length)]), rand() * 0.5);
      // a trace of the hearth still spills onto the shore nearest the house —
      // the warm gate lighting the medium it stands in, never the reverse
      a.lerp(b.set("#8A6A4E"), 0.12);
      a.multiplyScalar(0.5 + rand() * 0.22);
      arr[i * 3] = a.r;
      arr[i * 3 + 1] = a.g;
      arr[i * 3 + 2] = a.b;
    }
    return arr;
  }, []);
  useEffect(() => {
    const m = bank.current;
    if (!m) return;
    m.instanceColor = new THREE.InstancedBufferAttribute(bankColors, 3);
    m.instanceColor.needsUpdate = true;
  }, [bankColors]);

  const uniforms = useMemo(
    () =>
      WINDOWS.map((w, i) => ({
        uColor: { value: windowColor(w.hash) },
        uLit: { value: 0 },
        uTime: { value: 0 },
        uSeed: { value: (i + 1) * 0.73 },
        uFlick: { value: 0.06 },
        uGrid: { value: new THREE.Vector2(w.grid[0], w.grid[1]) },
        // v19 interior mapping
        uAtlas: { value: atlas },
        uCell: { value: new THREE.Vector2(i % 4, Math.floor(i / 4)) },
        uRoom: {
          value: new THREE.Vector3(
            w.size[0] / 2,
            w.size[1] / 2,
            THREE.MathUtils.clamp(w.size[0] * 0.85, 0.35, 0.7),
          ),
        },
        uCamLocal: { value: new THREE.Vector3(0, 0, 8) },
      })),
    [atlas],
  );
  // the glass bays: warm-neutral rooms (atlas cells the panes don't use)
  const bayUniforms = useMemo(
    () =>
      BAYS.map((w, i) => ({
        uColor: { value: new THREE.Color("#3A2C1E").lerp(KEYLIGHT, 0.35).multiplyScalar(2.2) },
        uLit: { value: 0 },
        uTime: { value: 0 },
        uSeed: { value: 3.1 + i * 1.7 },
        uFlick: { value: 0.05 },
        uGrid: { value: new THREE.Vector2(w.grid[0], w.grid[1]) },
        uAtlas: { value: atlas },
        uCell: { value: new THREE.Vector2(i === 0 ? 3 : 3, 1) },
        uRoom: {
          value: new THREE.Vector3(w.size[0] / 2, w.size[1] / 2, THREE.MathUtils.clamp(w.size[0] * 0.85, 0.35, 0.7)),
        },
        uCamLocal: { value: new THREE.Vector3(0, 0, 8) },
      })),
    [atlas],
  );
  const FIN_COUNT = Math.floor((FINS.x1 - FINS.x0) / FINS.pitch) + 1;

  const size = useThree((s) => s.size);
  const viewport = useThree((s) => s.viewport);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);

  // Cold-load shader compilation used to happen during the door swing. Warm
  // the now-decoded villa behind the opaque gate and publish readiness only
  // after the browser's parallel compiler settles.
  //
  // Two hard-won guards (caught live):
  // - compile the SCENE, never compileAsync(subtree, camera, scene): three
  //   treats the subtree as not-yet-added and counts its lights twice, so the
  //   villa's 3 directional lights compiled every lit program for 7 while the
  //   real frame has 4 — every warmed program was wrong and recompiled
  //   mid-dive (measured via the program cache keys, desktop and phone alike).
  // - never gl.compileAsync: a material disposed between compile() and its
  //   readiness poll throws inside a setTimeout and leaves the promise
  //   unsettled forever (that once starved the canvas to permanent black). We
  //   run the poll ourselves, still raced: readiness is a bounded signal,
  //   never a promise we trust; the gate arms itself at its ceiling either way.
  //
  // Everything the arrival reveals is warmed here, not just the villa:
  // compile() only walks VISIBLE objects, so the field and sky (hidden until
  // Enter / open) used to compile mid-dive, and textures only reach the GPU on
  // first draw — all 16 villa maps (176 mip uploads) landed in one frame in
  // the middle of the door swing (measured: a 1.45s long task on the phone
  // profile). Scenes opt in with `userData.warm`.
  useEffect(() => {
    const home = group.current;
    if (!home) return;
    let cancelled = false;
    let raf = 0;
    // This component only renders after its texture suspense resolved — the
    // staged load's middle beat: assets decoded, shaders warming.
    setWorldPhase("warming");
    const targets: THREE.Object3D[] = [home];
    scene.traverse((o) => {
      if (o.userData.warm && o !== home) targets.push(o);
    });
    const shown = targets.map((t) => t.visible);
    for (const t of targets) t.visible = true;
    // compileAsync's own readiness poll, minus its crash: three calls
    // `properties.get(m).currentProgram.isReady()` and throws once a material
    // was disposed mid-poll (a message-matched swallow missed Safari's and
    // Firefox's wording). A vanished program counts as ready.
    const compiling = gl.compile(scene, camera);
    targets.forEach((t, i) => (t.visible = shown[i]));
    const warmed = new Promise<void>((resolve) => {
      const poll = () => {
        if (cancelled) return resolve();
        for (const m of compiling) {
          const p = (gl.properties.get(m) as { currentProgram?: { isReady(): boolean } } | undefined)
            ?.currentProgram;
          if (!p || p.isReady()) compiling.delete(m);
        }
        if (compiling.size === 0) resolve();
        else setTimeout(poll, 10);
      };
      poll();
    });
    const settled = Promise.race([warmed, new Promise((resolve) => setTimeout(resolve, 4500))]);
    void settled.finally(() => {
      if (cancelled) return;
      // then make every texture GPU-resident, a few ms per frame so the
      // gate door keeps breathing while it happens
      const queue = new Set<THREE.Texture>();
      const collect = (v: unknown) => {
        if (v instanceof THREE.Texture) queue.add(v);
      };
      for (const t of targets) {
        t.traverse((o) => {
          const m = (o as THREE.Mesh).material;
          for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
            Object.values(mat).forEach(collect);
            const u = (mat as THREE.ShaderMaterial).uniforms;
            if (u) Object.values(u).forEach((x) => collect(x.value));
          }
        });
      }
      const pending = [...queue];
      const upload = () => {
        if (cancelled) return;
        const start = performance.now();
        while (pending.length && performance.now() - start < 6) gl.initTexture(pending.shift()!);
        if (pending.length) {
          raf = requestAnimationFrame(upload);
          return;
        }
        setWorldPhase("ready");
        setWorldReady(true);
      };
      upload();
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [camera, gl, mats, scene, setWorldReady, setWorldPhase]);
  // the house lives at z=2; scale so it composes the same at every viewport
  const layout = useMemo(() => {
    const zk = (CAMERA_Z - 2) / CAMERA_Z;
    const halfH = (viewport.height / 2) * zk;
    const halfW = (viewport.width / 2) * zk;
    const desktop = size.width >= 1180;
    const split = size.width >= 1180;
    return {
      halfH,
      // Desktop and tablet reserve the left side for the identity + grounds
      // and the orbit dial rides the center — the villa keeps the right third.
      // The v9 villa is wide (cantilever to x −2.4) and lower (~3.15 to the
      // flue top), so it scales larger than the cottage did and pulls in so
      // the full silhouette — cantilever tip, flue, wind element, steps —
      // sits inside frame with margin at 1440×900 AND 2000×1000.
      scale: halfH / (desktop ? 4.45 : split ? 4.6 : 6.3),
      x: desktop ? halfW * 0.46 : split ? halfW * 0.4 : 0,
      baseY: desktop ? -halfH * 0.5 : split ? -halfH * 0.4 : -halfH * 0.4,
      // the open house takes centre stage (v34): the identity, dial and card
      // step back, the exploded stack fills ~60-70% of the frame height
      // (teardown's composition rule) with room for callouts either side
      openX: desktop ? halfW * 0.1 : split ? halfW * 0.08 : 0,
      // phones: the stack shrinks a touch more so the lifted lantern clears
      // the name's rule above the house's band
      openDrop: desktop ? halfH * 0.1 : split ? halfH * 0.08 : halfH * 0.07,
      openScale: split ? 0.8 : 0.74,
    };
  }, [viewport.height, viewport.width, size.width]);

  // status is fresh (< 24h) → the builder is in: the work window burns.
  // (timestamp parsed in render — pure; the "now" comparison lives in the
  // frame loop, where impure clocks are allowed)
  const updatedMs = useMemo(
    () => (live.updatedAt ? new Date(live.updatedAt).getTime() : null),
    [live.updatedAt],
  );

  useFrame((state, d) => {
    const g = group.current;
    if (!g) return;
    const heroP = world.progress.hero.get();
    // During the dive the same house is already behind the thinning cloud
    // corridor, so the entrance resolves into Home instead of cutting to it.
    // Gate the rise on the model too, so the windows never float before walls.
    const active = world.gatePhase !== "pending" && heroP > 0.05 && modelReady.current;

    // Rise decisively during the entrance so the villa is already meeting the
    // opening aperture instead of arriving from below after the doorway has
    // cleared. Normal section navigation keeps the slower, ambient settle.
    const target = active ? 1 : 0;
    const riseRate = world.gatePhase === "diving" ? 2.8 : 1.1;
    k.current = THREE.MathUtils.damp(k.current, target, target < k.current ? 3.5 : riseRate, d);
    const on = k.current > 0.02;
    g.visible = on;
    if (!active && HOME_DIVE.hash) clearHomeDive(); // reset after arrival
    if (!on) {
      boot.current = 0;
      exK.current = 0;
      writeHomeOpenProgress(0);
      clearAnchors();
      return;
    }
    boot.current = active ? boot.current + d : 0;
    const t = state.clock.elapsedTime;
    const age = updatedMs === null ? Infinity : Date.now() - updatedMs;
    const builderIn = age > 0 && age < 24 * 3600 * 1000;
    // continuous 0..1: real weather night, or the sun-scrub's blended night
    const night = effNight(weather.isNight ? 1 : 0);

    // ── the open house: ONE damped value drives the levels, the ghost
    // walls, the room volumes and the stance (teardown rule 3). A dive keeps
    // the current pose; leaving home closes it.
    const openTarget = HOME_DIVE.hash ? exK.current : active ? HOME_OPEN.open : 0;
    exK.current = THREE.MathUtils.damp(
      exK.current,
      openTarget,
      openTarget > exK.current ? 2.4 : 3.2,
      d,
    );
    if (Math.abs(exK.current - openTarget) < 0.0005) exK.current = openTarget;
    const ex = exK.current;
    writeHomeOpenProgress(ex);
    const oe = ex * ex * (3 - 2 * ex);

    // ── stance: rise + orbit + lean ─────────────────────────────────
    const dragging = world.houseSpin.dragging.get();
    leanK.current = THREE.MathUtils.damp(leanK.current, 1 - dragging, 4, d);
    const snap = 3 + dragging * 9;
    if (!houseMetrics.current && modelReady.current) {
      const pos = g.position.clone();
      const rot = g.rotation.clone();
      const scl = g.scale.clone();
      g.position.set(0, 0, 0);
      g.rotation.set(0, 0, 0);
      g.scale.setScalar(1);
      g.updateWorldMatrix(true, true);
      const box = new THREE.Box3().setFromObject(g, true);
      houseMetrics.current = {
        midY: (box.min.y + box.max.y) / 2,
        height: box.max.y - box.min.y,
      };
      g.position.copy(pos);
      g.rotation.copy(rot);
      g.scale.copy(scl);
    }
    const metrics = houseMetrics.current;
    const staged = size.width < 1180 && HOME_STAGE.on && !!metrics;
    const scale = staged
      ? Math.min(layout.scale, (HOME_STAGE.height * 2 * layout.halfH * 0.9) / metrics.height)
      : layout.scale;
    g.position.x = THREE.MathUtils.lerp(layout.x, layout.openX, oe);
    g.position.y =
      (staged
        ? (0.5 - HOME_STAGE.y) * 2 * layout.halfH - metrics.midY * scale + (1 - k.current) * -5.0
        : layout.baseY + (1 - k.current) * -5.0) -
      layout.openDrop * oe;
    g.position.z = 2;
    g.scale.setScalar(scale * (0.96 + 0.04 * k.current) * (1 - (1 - layout.openScale) * oe));
    // open: a 3/4 axonometric — turned further and tipped toward you so every
    // floor reads (teardown: pick the camera for the mechanism)
    g.rotation.y = THREE.MathUtils.damp(
      g.rotation.y,
      0.2 + 0.3 * oe + world.pointer.x.get() * 0.2 * leanK.current + world.houseSpin.y.get(),
      snap,
      d,
    );
    g.rotation.x = THREE.MathUtils.damp(
      g.rotation.x,
      0.13 * oe - world.pointer.y.get() * 0.05 * leanK.current + world.houseSpin.x.get(),
      snap,
      d,
    );

    // the levels lift apart, bottom-up — written BEFORE every matrix read
    // below (dive target, knock step, uCamLocal, anchors)
    for (const l of HOUSE_LEVELS) {
      const grp = levelRefs.current[l];
      if (grp) grp.position.y = LIFT[l] * smooth(ex, LIFT_WINDOW[l][0], LIFT_WINDOW[l][1]);
    }
    // walls → x-ray: the opaque walls are untouched until the house starts
    // to open, then their ghost twins take over at alpha ≈ 1 and fade to a
    // fresnel edge (the handoff is invisible; the resting look never changes)
    const ghostOn = ex > 0.02;
    const ghostK = smooth(ex, 0.02, 0.45);
    for (const l of HOUSE_LEVELS) {
      const wall = wallRefs.current[l];
      if (wall) wall.visible = !ghostOn;
      const gm = ghostRefs.current[l];
      if (gm) gm.visible = ghostOn;
      // nearly opaque: write depth (no internal-face sorting); glass: don't
      const mat = ghostMats.current[l];
      if (mat) {
        const sh = mat.userData.ghost as { uniforms: Record<string, THREE.IUniform> } | undefined;
        if (sh) sh.uniforms.uGhost.value = ghostK;
        mat.depthWrite = ghostK < 0.3;
      }
    }
    // the dark backing cards + rain streaks belong to a SOLID wall
    for (const sg of solidRefs.current) if (sg) sg.visible = ex < 0.25;
    // the rooms light up inside — one accent: the room you point at
    const volK = smooth(ex, 0.3, 0.8);
    for (let i = 0; i < ROOM_VOLUMES.length; i++) {
      const vg = volRefs.current[i];
      if (vg) vg.visible = volK > 0.002;
      const accent = HOME_HOVER.hash ? (HOME_HOVER.hash === ROOM_VOLUMES[i].hash ? 1.9 : 0.35) : 1;
      const vm = volMats.current[i];
      if (vm) vm.uniforms.uOpacity.value = volK * accent * 0.85;
      const em = edgeMats.current[i];
      if (em) em.opacity = volK * (accent > 1 ? 0.95 : 0.42);
    }
    // the shadow key's frustum grows with the lifted stack (and only then —
    // the resting shadow keeps its texel density)
    const sc = keyLight.current?.shadow.camera;
    if (sc) {
      const top = 3.6 + 2.0 * ex;
      if (Math.abs(sc.top - top) > 1e-4) {
        sc.top = top;
        sc.updateProjectionMatrix();
      }
    }

    // ── the dive: the clicked window comes to meet you ──────────────
    if (HOME_DIVE.hash) {
      const e = smooth((performance.now() - HOME_DIVE.at) / 620, 0, 1);
      const ee = e * e;
      const wi = WINDOWS.findIndex((w) => w.hash === HOME_DIVE.hash);
      const pane = wi >= 0 ? winMeshes.current[wi] : null;
      if (pane) {
        g.updateMatrixWorld();
        // the pane's own world position — it may sit on a lifted level
        pane.getWorldPosition(scratch.v);
        g.position.x -= scratch.v.x * ee;
        g.position.y -= scratch.v.y * ee;
        g.position.z += ee * 6.5;
        g.scale.multiplyScalar(1 + ee * 1.6);
        lit.current[wi] = Math.min(lit.current[wi] + d * 3, 2.2);
      }
    }

    // ── the knock: the pivot door swings open, the doorway floods ───
    doorK.current = THREE.MathUtils.damp(
      doorK.current,
      HOME_KNOCK.open,
      HOME_KNOCK.open ? 3 : 2.5,
      d,
    );
    const dk = doorK.current;
    // v35: INWARD, into the vestibule (houseGeometry VESTIBULE) — a real
    // front door; the arc stays inside the void (free edge ≥ 0.18 clear of
    // the back wall at full swing)
    if (door.current) door.current.rotation.y = dk * 1.4;
    if (doorGlowMat.current) doorGlowMat.current.opacity = dk * (0.65 + night * 0.3) * k.current;
    // (v34: the old "step toward the door" is gone — the knock now OPENS the
    // house, and the step's zoom-in fought the open stance: in, then out,
    // twice — the v15 "zoom-out after arrival" read, measured on screencast)
    g.updateMatrixWorld();

    // ── the kinetic fins: they turn with the REAL sun (effMinutes — so
    // dragging the sun turns them too), shading the study row by day and
    // standing open (edge-on) at night; in front of a hovered room they open
    const fm = fins.current;
    if (fm) {
      if (!finAngles.current || finAngles.current.length !== FIN_COUNT) finAngles.current = new Float32Array(FIN_COUNT);
      const ang = finAngles.current;
      const mins = effMinutes(localMinutes("America/Chicago"));
      const isoMin = (iso: string | null, fb: number) =>
        iso ? Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16)) : fb;
      const rise = isoMin(weather.sunrise, 390);
      const set = isoMin(weather.sunset, 1230);
      const frac = (mins - rise) / Math.max(set - rise, 1);
      const day = frac > 0 && frac < 1 ? 1 : 0;
      const sunAng = day * (frac - 0.5) * 2 * FINS.maxTurn;
      const hovered = WINDOWS.find((w) => w.hash === HOME_HOVER.hash && WIN_LEVEL[w.hash] === "upper" && w.normal[2] === 1);
      for (let i = 0; i < FIN_COUNT; i++) {
        const x = FINS.x0 + i * FINS.pitch;
        const open = hovered && Math.abs(x - hovered.pos[0]) < hovered.size[0] / 2 + 0.05;
        const want = open ? 0 : sunAng * (0.85 + 0.15 * Math.sin(i * 0.7));
        ang[i] = THREE.MathUtils.damp(ang[i], want, open ? 6 : 1.2, d);
        dummy.position.set(x, FINS.y, FINS.z);
        dummy.rotation.set(0, ang[i], 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        fm.setMatrixAt(i, dummy.matrix);
      }
      fm.instanceMatrix.needsUpdate = true;
    }
    // the wing's lit edge — a line of warm light under the floating roof
    if (edgeMat.current) edgeMat.current.opacity = k.current * (0.28 + 0.55 * night);

    // ── windows: boot one by one, then live ─────────────────────────
    const base = 0.36 + night * 0.79; // day: soft glass; night: lit from inside
    if (fill.current) {
      // dropped 0.85 → 0.5 (v19): the shadowless frontal fill was drowning
      // the shadow caster; the caster is the key now
      fill.current.intensity = THREE.MathUtils.damp(
        fill.current.intensity,
        0.5 - 0.22 * night,
        2,
        d,
      );
    }
    if (rim.current) {
      // the back edge that lifts the roofline off the dark sky — warm by day,
      // moon-cool by night; kept low so walls never reach the Bloom threshold
      rim.current.intensity = THREE.MathUtils.damp(
        rim.current.intensity,
        0.22 + night * 0.12,
        2,
        d,
      );
      rim.current.color.lerpColors(RIM_DAY, RIM_NIGHT, night);
    }
    const remembered = lastRoom();
    // v13 — the medium passes through the house. The field's own phase moves
    // the panes ±4%: proof that it isn't a separate entity behind the glass,
    // it's within everything. Felt, never seen — if you can spot it in a
    // single frame it is too strong. Returns 0 off-stage (staleness guard),
    // so the panes are dead-steady in every room but home.
    const breath = 1 + 0.04 * fieldPulse();
    for (let i = 0; i < WINDOWS.length; i++) {
      const w = WINDOWS[i];
      const mat = winMats.current[i];
      if (!mat) continue;
      const bootRamp = smooth(boot.current, 0.5 + i * 0.16, 1.15 + i * 0.16);
      let want = base;
      if (w.hash === remembered) want *= 1.35; // the light left on
      if (w.hash === "work" && builderIn) want *= 1.3; // the builder is in
      if (HOME_HOVER.hash === w.hash) want = Math.max(want * 1.6, 1.35);
      want *= bootRamp;
      want *= breath;
      if (!HOME_DIVE.hash || HOME_DIVE.hash !== w.hash) {
        lit.current[i] = THREE.MathUtils.damp(lit.current[i], want, 5, d);
      }
      mat.uniforms.uLit.value = lit.current[i];
      mat.uniforms.uTime.value = t;
      mat.uniforms.uFlick.value =
        w.hash === "work" && builderIn ? 0.16 : HOME_HOVER.hash === w.hash ? 0.1 : 0.06;
      // interior mapping: the shader needs the camera in pane-LOCAL space
      // (GLSL ES 1.00 has no inverse(); one vector transform per pane is free)
      const mesh = winMeshes.current[i];
      if (mesh) {
        scratch.cam.copy(state.camera.position);
        mesh.worldToLocal(scratch.cam);
        (mat.uniforms.uCamLocal.value as THREE.Vector3).copy(scratch.cam);
      }
    }
    // the glass bays light with the house (after the seven rooms boot)
    for (let i = 0; i < BAYS.length; i++) {
      const bm = bayMats.current[i];
      if (!bm) continue;
      bm.uniforms.uLit.value = base * 0.9 * smooth(boot.current, 1.6 + i * 0.2, 2.3 + i * 0.2) * breath;
      bm.uniforms.uTime.value = t;
      const mesh = bayMeshes.current[i];
      if (mesh) {
        scratch.cam.copy(state.camera.position);
        mesh.worldToLocal(scratch.cam);
        (bm.uniforms.uCamLocal.value as THREE.Vector3).copy(scratch.cam);
      }
    }
    if (seamMat.current) {
      // the hearth seam under the door breathes on the gate's 7s rhythm
      seamMat.current.opacity =
        k.current * (0.7 + 0.3 * Math.sin((t * Math.PI * 2) / 7)) *
        (HOME_HOVER.hash === "door" ? 1.4 : 1);
    }

    // ── light spill pools under the lit rooms (full tier, after dark) ─
    if (full) {
      const sp = spillMats.current;
      if (sp[0]) sp[0].opacity = night * Math.min(lit.current[0], 1.4) * 0.2 * k.current;
      if (sp[1]) sp[1].opacity = night * Math.min(lit.current[1], 1.4) * 0.2 * k.current;
      if (sp[2] && stripMat.current) sp[2].opacity = night * stripMat.current.opacity * 0.35;
    }

    // the sky's wind scalar (bank sway + wind element; smoke retired in v10)
    const wind = WIND[weather.condition] ?? 0.2;

    // ── the entry light strip: steady, warmer after dark ────────────
    if (stripMat.current) {
      stripMat.current.opacity =
        k.current * (0.52 + night * 0.4) * (1 + 0.03 * Math.sin(t * 0.7));
    }

    // ── the weathervane turns with the real wind ────────────────────
    if (vane.current) {
      // meteorological degrees (wind FROM); null → an easy idle heading with
      // the sky's own restlessness so the vane is never dead
      const spd = weather.wind ?? wind * 18;
      vaneYaw.current = THREE.MathUtils.damp(
        vaneYaw.current,
        THREE.MathUtils.degToRad(weather.windDeg ?? 135),
        1.5,
        d,
      );
      const gust = Math.min(Math.max(spd, 0), 30) / 30;
      vane.current.rotation.y =
        vaneYaw.current + Math.sin(t * (1.1 + gust * 1.6)) * gust * 0.22;
    }

    // ── fireflies: the yard wakes after dark (full tier, kind skies) ─
    const fl = flies.current;
    if (fl) {
      const wantFlies =
        night > 0.5 && world.tier === "full" && FLY_SKIES.has(weather.condition)
          ? k.current
          : 0;
      flyK.current = THREE.MathUtils.damp(flyK.current, wantFlies, 1.5, d);
      const fk = flyK.current;
      fl.visible = fk > 0.01;
      if (fl.visible) {
        for (let i = 0; i < FLY_COUNT; i++) {
          const seed = flySeeds[i];
          const blinkRaw = Math.sin(t * (0.7 + seed * 0.9) + seed * 40);
          const blink = Math.max(0, blinkRaw) ** 2;
          dummy.position.set(
            Math.sin(t * (0.13 + seed * 0.11) + seed * 31) * 2.45,
            0.3 + Math.sin(t * (0.17 + seed * 0.13) + seed * 17) * 0.4 + Math.sin(t * 0.31 + seed * 7) * 0.12,
            0.55 + Math.sin(t * (0.09 + seed * 0.07) + seed * 11) * 0.6 + 0.45,
          );
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(Math.max(0.055 * (0.35 + blink) * fk, 0.001));
          dummy.updateMatrix();
          fl.setMatrixAt(i, dummy.matrix);
        }
        fl.instanceMatrix.needsUpdate = true;
      }
    }

    // ── the cloud skirt billows gently ──────────────────────────────
    const bk = bank.current;
    if (bk) {
      for (let i = 0; i < BANK.length; i++) {
        const [x, y, s, z] = BANK[i];
        dummy.position.set(
          x + Math.sin(t * 0.14 + i * 1.7) * (0.1 + wind * 0.08),
          y + Math.cos(t * 0.11 + i * 2.3) * 0.06,
          z,
        );
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(s * (1 + Math.sin(t * 0.09 + i) * 0.04));
        dummy.updateMatrix();
        bk.setMatrixAt(i, dummy.matrix);
      }
      bk.instanceMatrix.needsUpdate = true;
    }

    // ── project the hotspot anchors for the DOM stage ───────────────
    const cam = state.camera;
    const halfWpx = size.width / 2;
    const halfHpx = size.height / 2;
    // panes project from their OWN world transform (v34): on the open house
    // they ride lifted levels, and the root group alone would leave the
    // hotspots + callouts at the unexploded positions
    const writeAnchor = (
      key: RoomHash | "door",
      pos: [number, number, number],
      normal: [number, number, number],
      h: number,
      from: THREE.Object3D = g,
    ) => {
      scratch.v.set(...pos);
      from.localToWorld(scratch.v);
      from.getWorldQuaternion(scratch.q);
      scratch.n.set(...normal).applyQuaternion(scratch.q).normalize();
      scratch.c.copy(cam.position).sub(scratch.v).normalize();
      const facing = smooth(scratch.n.dot(scratch.c), 0.15, 0.45);
      scratch.top.set(pos[0], pos[1] + h / 2, pos[2]);
      from.localToWorld(scratch.top);
      const a = scratch.v.project(cam);
      const b = scratch.top.project(cam);
      bridgeAnchor(key, {
        x: (a.x + 1) * halfWpx,
        y: (1 - a.y) * halfHpx,
        vis: k.current * facing * (HOME_DIVE.hash ? 0 : 1),
        size: Math.abs(a.y - b.y) * halfHpx * 2,
      });
    };
    for (const w of WINDOWS) {
      // pos/normal stay house-local; the level group carries the lift
      writeAnchor(w.hash, w.pos, w.normal, w.size[1], levelRefs.current[WIN_LEVEL[w.hash]] ?? g);
    }
    writeAnchor("door", DOOR_POS, [0, 0, 1], 1.0);
  });

  return (
    <group ref={group} visible={false}>
      {/* frontal warm fill — the hearth light the camera sees the house by
          (0.5 since v19: the shadow caster is the key now) */}
      <directionalLight ref={fill} position={[1.5, 2.5, 8]} intensity={0.5} color="#E8C9A8" />
      {/* low western ember, so an orbited face never goes black */}
      <directionalLight position={[-6, 1.5, 5]} intensity={0.3} color="#C97B4F" />
      {/* back rim — separates the roofline from the dark sky (mood in the loop) */}
      <directionalLight ref={rim} position={[-3.5, 3, -6]} intensity={0.2} color="#E8C9A8" />
      {/* real grounding (full tier): a warm key casts the cottage's shadow onto
          a transparent catcher disc at its feet; the fake pool below thins so
          they don't double up. Light lives in the group so it rides the rise. */}
      {/* v19 shadow rebalance: the caster used to run at 0.5 against ~2.6 of
          shadowless light (16% self-shadowing = flat-lit facade). Now it IS
          the key at 0.9 (the frontal fill dropped to 0.5 in the loop), on a
          2048 map with a frustum shrunk to the house so the cantilever
          soffit, slat stripes and railing actually shadow the walls. */}
      {full && (
        <>
          <directionalLight
            ref={keyLight}
            castShadow
            position={[1.8, 5, 2.5]}
            intensity={0.9}
            color="#E8C9A8"
            shadow-mapSize={[2048, 2048]}
            shadow-bias={-0.0006}
            shadow-normalBias={0.025}
          >
            <orthographicCamera attach="shadow-camera" args={[-2.6, 2.6, 3.6, -1.2, 0.1, 14]} />
          </directionalLight>
          <mesh position={[0, 0.02, 0.35]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[2.9, 48]} />
            <shadowMaterial transparent opacity={0.45} depthWrite={false} />
          </mesh>
        </>
      )}
      {/* soft contact pool — a radial-falloff sprite, not a painted disc
          (the hard circle edge was the audit's "hand-drawn shadow" tell) */}
      <mesh position={[0, -0.2, 0.45]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.6, 5.2]} />
        <meshBasicMaterial
          color="#0d0a08"
          alphaMap={flyTexture}
          transparent
          opacity={full ? 0.32 : 0.5}
          depthWrite={false}
        />
      </mesh>
      {/* v19: warm pools where the lit rooms spill onto the ground after
          dark — additive but far under the Bloom threshold; the panes, strip
          and seam stay the only designated brights */}
      {full &&
        SPILLS.map((s, i) => (
          <mesh key={i} position={[s.x, 0.015, s.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[s.w, s.w * 0.7]} />
            <meshBasicMaterial
              ref={(m) => {
                spillMats.current[i] = m;
              }}
              map={flyTexture}
              color={new THREE.Color("#E9C27E").multiplyScalar(0.55)}
              transparent
              opacity={0}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        ))}
      {/* the villa — hand-modeled, PBR-textured (v10), merged per LEVEL ×
          material (v34) so the open house can lift it apart. Everything that
          belongs to a level lives in its group and rides the lift. */}
      {HOUSE_LEVELS.map((level) => (
        <group
          key={level}
          ref={(el) => {
            levelRefs.current[level] = el;
          }}
        >
          {HOUSE_MAT_KEYS.map((key) => {
            const geo = geos[level][key];
            if (!geo) return null;
            return (
              <mesh
                key={key}
                ref={
                  key === "concrete"
                    ? (el) => {
                        wallRefs.current[level] = el;
                      }
                    : undefined
                }
                geometry={geo}
                material={mats[key]}
                castShadow={full}
                receiveShadow={full}
              />
            );
          })}
          {/* the walls' x-ray twin — hidden at rest; takes over as it opens */}
          {geos[level].concrete && (
            <mesh
              ref={(el) => {
                ghostRefs.current[level] = el;
              }}
              geometry={geos[level].concrete}
              receiveShadow={full}
            >
              <meshStandardMaterial
                ref={(el) => {
                  ghostMats.current[level] = el;
                }}
                map={mats.concrete.map}
                normalMap={mats.concrete.normalMap}
                roughnessMap={mats.concrete.roughnessMap}
                aoMap={mats.concrete.aoMap}
                aoMapIntensity={0.85}
                color="#D6CBB8"
                envMapIntensity={0.24}
                transparent
                dithering
                onBeforeCompile={ghostCompile}
              />
            </mesh>
          )}

          {level === "roof" && (
            // the rooftop wind element — a minimal fin that takes the real wind
            <group position={VANE_POS}>
              <mesh position={[0, 0.15, 0]} material={mats.bronze}>
                <cylinderGeometry args={[0.012, 0.012, 0.3, 10]} />
              </mesh>
              <group ref={vane} position={[0, 0.28, 0]}>
                <mesh material={mats.bronze}>
                  <boxGeometry args={[0.28, 0.012, 0.012]} />
                </mesh>
                <mesh position={[-0.12, 0, 0]} material={mats.bronze}>
                  <boxGeometry args={[0.07, 0.055, 0.008]} />
                </mesh>
              </group>
            </group>
          )}

          {level === "ground" && (
            <>
              {/* the pivot door — brushed metal on a true offset pivot
                  (DOOR_PIVOT), swung by the knock; its pull bars ride the
                  leaf, the pivot plates + threshold stay put
                  (buildDoorHardware, shared with the gate) */}
              <group ref={door} position={DOOR_PIVOT}>
                <mesh position={[DOOR_LEAF_X, 0, 0]} material={mats.door} castShadow={full}>
                  <boxGeometry args={DOOR_SIZE} />
                </mesh>
                <mesh geometry={doorHw.front} material={mats.bronze} castShadow={full} />
                <mesh geometry={doorHw.back} material={mats.bronze} />
              </group>
              <mesh position={DOOR_PIVOT} geometry={doorHw.fixed} material={mats.bronze} />
              {/* warm interior light just inside the doorway — floods on the knock */}
              <mesh position={DOORWAY_POS}>
                <planeGeometry args={[0.52, 1.12]} />
                <meshBasicMaterial
                  ref={doorGlowMat}
                  color={new THREE.Color("#E9C27E").multiplyScalar(2.0)}
                  transparent
                  opacity={0}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
              {/* the recessed entry strip (steady, night-brighter) + the
                  under-door seam (the gate's vocabulary) — lit from within */}
              <mesh position={STRIP_POS}>
                <planeGeometry args={[0.62, 0.045]} />
                <meshBasicMaterial
                  ref={stripMat}
                  color={new THREE.Color("#E9C27E").multiplyScalar(2.2)}
                  transparent
                  opacity={0}
                  toneMapped={false}
                />
              </mesh>
              <mesh position={SEAM_POS}>
                <planeGeometry args={SEAM_SIZE} />
                <meshBasicMaterial
                  ref={seamMat}
                  color={new THREE.Color("#E9C27E").multiplyScalar(2.4)}
                  transparent
                  opacity={0}
                  toneMapped={false}
                />
              </mesh>
            </>
          )}

          {level === "ground" &&
            BAYS.map((w, i) => {
              const rot: [number, number, number] | undefined = w.normal[0]
                ? [0, (Math.PI / 2) * w.normal[0], 0]
                : undefined;
              return (
                <group key={`bay-${i}`}>
                  <mesh
                    position={[w.pos[0] - w.normal[0] * 0.005, w.pos[1], w.pos[2] - w.normal[2] * 0.005]}
                    rotation={rot}
                  >
                    <planeGeometry args={[w.size[0] + 0.07, w.size[1] + 0.07]} />
                    <meshStandardMaterial color="#171009" roughness={0.85} envMapIntensity={0.15} />
                  </mesh>
                  <mesh
                    position={w.pos}
                    rotation={rot}
                    ref={(m) => {
                      bayMeshes.current[i] = m;
                    }}
                  >
                    <planeGeometry args={w.size} />
                    <shaderMaterial
                      ref={(m) => {
                        bayMats.current[i] = m;
                      }}
                      vertexShader={WINDOW_VERT}
                      fragmentShader={WINDOW_FRAG}
                      uniforms={bayUniforms[i]}
                      transparent
                      depthWrite={false}
                      toneMapped={false}
                    />
                  </mesh>
                  <mesh
                    position={[w.pos[0] + w.normal[0] * 0.012, w.pos[1], w.pos[2] + w.normal[2] * 0.012]}
                    rotation={rot}
                    material={glassMat}
                  >
                    <planeGeometry args={w.size} />
                  </mesh>
                </group>
              );
            })}

          {level === "roof" && (
            <mesh position={[ROOF_EDGE.x, ROOF_EDGE.y, ROOF_EDGE.z]}>
              <boxGeometry args={[ROOF_EDGE.w - 0.04, 0.01, 0.01]} />
              <meshBasicMaterial
                ref={edgeMat}
                color={new THREE.Color("#E9C27E").multiplyScalar(0.95)}
                transparent
                opacity={0}
              />
            </mesh>
          )}

          {level === "upper" && (
            <>
              {/* the kinetic fins — timber, turning with the sun */}
              <instancedMesh
                ref={fins}
                args={[undefined, undefined, FIN_COUNT]}
                material={mats.wood}
                castShadow={full}
                frustumCulled={false}
              >
                <boxGeometry args={[FINS.thick, FINS.h, FINS.depth]} />
              </instancedMesh>
              {/* terrace balustrade glass (v19) — real infill between the
                  bronze posts; the empty rail read as scaffolding */}
              <mesh position={[1.42, 1.72, 1.12]} material={glassMat}>
                <planeGeometry args={[0.84, 0.3]} />
              </mesh>
              <mesh position={[1.84, 1.72, 0.07]} rotation={[0, Math.PI / 2, 0]} material={glassMat}>
                <planeGeometry args={[2.1, 0.3]} />
              </mesh>
            </>
          )}

          {/* this level's glass panes — dark backing, warm silk light, real
              glazing sheen — and the room each one opens onto */}
          {WINDOWS.map((w, i) => {
            if (WIN_LEVEL[w.hash] !== level) return null;
            const rot: [number, number, number] | undefined = w.normal[0]
              ? [0, (Math.PI / 2) * w.normal[0], 0]
              : undefined;
            const vol = ROOM_VOLUMES[i];
            return (
              <group key={w.hash}>
                <group
                  ref={(el) => {
                    solidRefs.current[i] = el;
                  }}
                >
                  <mesh
                    position={[
                      w.pos[0] - w.normal[0] * 0.005,
                      w.pos[1],
                      w.pos[2] - w.normal[2] * 0.005,
                    ]}
                    rotation={rot}
                  >
                    <planeGeometry args={[w.size[0] + 0.07, w.size[1] + 0.07]} />
                    <meshStandardMaterial color="#171009" roughness={0.85} envMapIntensity={0.15} />
                  </mesh>
                  {/* v19 weathering: rain-wash under the front sills */}
                  {w.normal[2] === 1 && w.hash !== "mind" && (
                    <mesh
                      position={[
                        w.pos[0],
                        w.pos[1] - w.size[1] / 2 - 0.15,
                        w.pos[2] + HOUSE_DIMS.recess + 0.002,
                      ]}
                    >
                      <planeGeometry args={[w.size[0] + 0.06, 0.17]} />
                      <meshBasicMaterial map={streaks} transparent opacity={0.5} depthWrite={false} />
                    </mesh>
                  )}
                </group>
                <mesh
                  position={w.pos}
                  rotation={rot}
                  ref={(m) => {
                    winMeshes.current[i] = m;
                  }}
                >
                  <planeGeometry args={w.size} />
                  <shaderMaterial
                    ref={(m) => {
                      winMats.current[i] = m;
                    }}
                    vertexShader={WINDOW_VERT}
                    fragmentShader={WINDOW_FRAG}
                    uniforms={uniforms[i]}
                    transparent
                    depthWrite={false}
                    toneMapped={false}
                  />
                </mesh>
                <mesh
                  position={[
                    w.pos[0] + w.normal[0] * 0.012,
                    w.pos[1],
                    w.pos[2] + w.normal[2] * 0.012,
                  ]}
                  rotation={rot}
                  material={glassMat}
                >
                  <planeGeometry args={w.size} />
                </mesh>
                {/* the open house: the room behind the glass, lit (v34) */}
                <group
                  ref={(el) => {
                    volRefs.current[i] = el;
                  }}
                  position={vol.center}
                >
                  <mesh>
                    <boxGeometry args={vol.size} />
                    <shaderMaterial
                      ref={(m) => {
                        volMats.current[i] = m;
                      }}
                      vertexShader={ROOM_VERT}
                      fragmentShader={ROOM_FRAG}
                      uniforms={roomUniforms[i]}
                      transparent
                      depthWrite={false}
                      side={THREE.DoubleSide}
                    />
                  </mesh>
                  <lineSegments geometry={roomEdges[i]}>
                    <lineBasicMaterial
                      ref={(m) => {
                        edgeMats.current[i] = m;
                      }}
                      color={roomColor(w.hash).multiplyScalar(1.15)}
                      transparent
                      opacity={0}
                      depthWrite={false}
                    />
                  </lineSegments>
                </group>
              </group>
            );
          })}
        </group>
      ))}
      {/* the shore the house stands in — opacity dropped 0.85 → 0.42 with the
          v13 cool re-tint: the puff read came from saturation and density, not
          from the sprite. At 0.42 it beds the villa as haze, not weather. */}
      <instancedMesh ref={bank} args={[undefined, undefined, BANK.length]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={texture} transparent opacity={0.42} depthWrite={false} toneMapped={false} dithering />
      </instancedMesh>
      {/* fireflies — ember sparks over the cloud skirt, night only; they live
          in the house group so a drag orbits them with the yard */}
      <instancedMesh ref={flies} args={[undefined, undefined, FLY_COUNT]} frustumCulled={false} visible={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={flyTexture}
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
