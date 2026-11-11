"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { useWorld } from "../WorldProvider";
import { WORK_STAGE } from "../workBridge";
import { glowTexture } from "./SkyScene";
import { WORK } from "@/lib/content";

/**
 * v35 — THE EXHIBITION (owner: "design our portfolio something extraordinary
 * designer… not resume — we are founder by itself, just a thing we do and
 * share"). The Work room is a dark gallery: four stone plinths on a slow arc,
 * each holding a sculpted piece true to the project's own words —
 *
 *   Financial Terminal  a floating glass terminal, almost empty: one quiet
 *                       line and a faint grid. NO numbers, NO fake data —
 *                       "does its job and then gets out of the way"
 *   Free AI Tools       an open grid of glass tool tiles, breathing as a wave
 *   Sapien              a mirror whose inner light follows YOUR cursor — you
 *                       find your own mind inside the machine
 *   Buddhi              a silent lattice: one signal crosses it in four hops
 *                       and nothing lights along the way — no visible chain
 *
 * ONE input: `world.workFocus` (0→4), animated by Work.tsx to the card
 * crossing the reading band — the arc turns so that piece stands front and
 * lit.
 *
 * v36 — AruVINDU, the main work, is focus 0: it takes the arc's front slot
 * as "plinth −1" (no plinth — it floats), so at focus 0 the four project
 * pieces stand back to the right, and the arc turns exactly as before from
 * focus 1. Its piece is the three images his text names and nothing else —
 * the Bindu ("the point… the source from which multiplicity may be
 * understood to unfold", the room's one Bloom bright), the lotus
 * ("unfolding, emergence"), and the torus ("movement emerging, circulating…
 * returning without losing connection to its center"). NO yantra geometry
 * (the site rule). As the projects take the front it rises into the
 * gallery's sky and stays there as a small point over everything. No real lights are added (the room's atmosphere lights the pieces;
 * a new light would recompile every lit program on first entry) — the light
 * cones are soft additive shaders. Zero texture fetches. Presence =
 * progress.work > 0.05, in 1.1 / out 3.5, sinking on exit.
 *
 * v37 — THE TURNING GALLERY (phones / portrait). When the DOM gallery is up
 * (`WORK_STAGE.on`, written by WorkGallery from its window's rect) the scene
 * stops sitting pinned at the screen's centre under the cards. It stands IN
 * the gallery's clear window and follows the page:
 *   · the group is scaled to the window and set so the plinth-top line sits
 *     0.3·s above the window's foot (the opaque plate hides the rest of the
 *     plinth — the piece reads as standing behind a label rail);
 *   · each plinth's x is SOLVED FROM THE PROJECTION, so one slide of scroll
 *     moves a piece exactly one slide on screen at any aspect ratio and it
 *     stays attached to its plate; depth and yaw still come from the arc;
 *   · AruVindu's piece is centred in the window at focus 0, then parks at
 *     the window's top corner as a small point (top-centre would land on
 *     Sapien's mirror);
 *   · the cones are shortened to the window, and the additive gains are
 *     lifted where there is no Bloom to carry them.
 * With `WORK_STAGE.on` false every line below behaves exactly as before.
 */

const N = WORK.length;
const R = 3.1; // the arc's radius
const STEP = 0.66; // radians between plinths
const PLINTH = { w: 0.64, h: 1.0, d: 0.64 };
const NOW = new THREE.Color("#7FB58A"); // the site's live green (building)
const GOLD = new THREE.Color("#E9C27E");
const LINE = new THREE.Color("#D9B27A");
// AruVindu's piece (local units, inside the ×1.6 gallery group)
const LEAD_FRONT = new THREE.Vector3(0, 1.2, 0.15);
const LEAD_SKY = new THREE.Vector3(0, 2.9, -2.4);
const PETALS = 16;

const smooth = (v: number, a: number, b: number) => {
  const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const hash = (n: number) => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
// the terminal's screen: dark glass, a faint grid, one calm drifting line.
// Deliberately no digits — the brief forbids metrics and fake data.
const SCREEN_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uK;
  uniform vec3 uLine;
  varying vec2 vUv;
  void main() {
    vec2 uv = vUv;
    float gy = abs(fract(uv.y * 5.0) - 0.5);
    float gx = abs(fract(uv.x * 8.0) - 0.5);
    float grid = smoothstep(0.482, 0.5, gy) * 0.5 + smoothstep(0.488, 0.5, gx) * 0.25;
    float y = 0.5 + 0.16 * sin(uv.x * 4.6 + uTime * 0.22) + 0.06 * sin(uv.x * 12.0 - uTime * 0.17);
    float d = abs(uv.y - y);
    float line = 1.0 - smoothstep(0.003, 0.011, d);
    float halo = (1.0 - smoothstep(0.0, 0.08, d)) * 0.18;
    float edge = smoothstep(0.0, 0.04, uv.x) * smoothstep(1.0, 0.96, uv.x) * smoothstep(0.0, 0.05, uv.y) * smoothstep(1.0, 0.95, uv.y);
    vec3 col = vec3(0.035, 0.04, 0.05) + grid * vec3(0.05, 0.055, 0.06) + uLine * (line * 0.72 + halo);
    gl_FragColor = vec4(min(col, vec3(0.72)) * uK, (0.86 * edge + line * 0.1) * uK);
  }
`;
// the torus: meridians round the tube, each carrying one dash that runs out
// over the top, down through the centre and back (the poloidal flow his
// image describes). Additive and dim, far under Bloom; the Bindu inside it
// is the only bright.
const TORUS_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uK;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    float m = fract(vUv.x * 20.0);
    float line = 1.0 - smoothstep(0.0, 0.05, min(m, 1.0 - m));
    float idx = floor(vUv.x * 20.0);
    float ph = fract(vUv.y - uTime * 0.07 + fract(sin(idx * 12.9898) * 43758.5453) * 0.3);
    float dash = smoothstep(0.0, 0.06, ph) * (1.0 - smoothstep(0.06, 0.32, ph));
    float rim = pow(1.0 - clamp(abs(dot(normalize(vN), normalize(vView))), 0.0, 1.0), 2.0);
    float v = line * (0.03 + 0.24 * dash) + rim * 0.05;
    gl_FragColor = vec4(min(uColor * v, vec3(0.25)) * uK, 1.0);
  }
`;
// a soft volumetric spot: brightest at its source, fading down and to its
// silhouette — additive, far under the Bloom threshold
const CONE_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vUv = uv;
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const CONE_FRAG = /* glsl */ `
  uniform float uK;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    float face = pow(clamp(abs(dot(normalize(vN), normalize(vView))), 0.0, 1.0), 1.6);
    float fall = pow(clamp(vUv.y, 0.0, 1.0), 1.3);
    gl_FragColor = vec4(uColor * face * fall * uK, 1.0);
  }
`;

export function WorkScene() {
  const world = useWorld();
  const size = useThree((s) => s.size);
  const group = useRef<THREE.Group>(null);
  const arc = useRef<THREE.Group>(null);
  const k = useRef(0);
  const plinths = useRef<(THREE.Group | null)[]>([]);
  const coneMats = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const statusMats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const screenMat = useRef<THREE.ShaderMaterial>(null);
  const tiles = useRef<THREE.InstancedMesh>(null);
  const mirrorLight = useRef<THREE.Mesh>(null);
  const mirrorLightMat = useRef<THREE.MeshBasicMaterial>(null);
  const nodes = useRef<THREE.InstancedMesh>(null);
  const floorMat = useRef<THREE.MeshStandardMaterial>(null);
  const lead = useRef<THREE.Group>(null);
  const lotus = useRef<THREE.InstancedMesh>(null);
  const cones = useRef<(THREE.Mesh | null)[]>([]);
  // the staged layout, latched: the gallery clears WORK_STAGE as the room
  // unmounts, and the scene must keep its layout while it sinks away
  const stage = useRef({ on: false, x: 0.5, y: 0.4, width: 0.86, height: 0.36, pitch: 0.89 });
  const lotusMat = useRef<THREE.MeshStandardMaterial>(null);
  const torusMat = useRef<THREE.ShaderMaterial>(null);
  const haloMat = useRef<THREE.SpriteMaterial>(null);
  const poolMat = useRef<THREE.MeshBasicMaterial>(null);

  const glow = useMemo(() => glowTexture(), []);
  useEffect(() => () => glow.dispose(), [glow]);
  const plinthGeo = useMemo(() => new RoundedBoxGeometry(PLINTH.w, PLINTH.h, PLINTH.d, 3, 0.03), []);
  const tileGeo = useMemo(() => new RoundedBoxGeometry(0.17, 0.17, 0.17, 2, 0.025), []);
  const slabGeo = useMemo(() => new RoundedBoxGeometry(0.92, 0.6, 0.035, 2, 0.012), []);
  // a petal: an ellipsoid whose base sits at the origin, pointing +z
  const petalGeo = useMemo(() => new THREE.SphereGeometry(1, 16, 10).translate(0, 0, 1).scale(0.075, 0.018, 0.11), []);
  const torusGeo = useMemo(() => new THREE.TorusGeometry(0.5, 0.2, 24, 96).rotateX(Math.PI / 2), []);
  useEffect(
    () => () => {
      plinthGeo.dispose();
      tileGeo.dispose();
      slabGeo.dispose();
      petalGeo.dispose();
      torusGeo.dispose();
    },
    [plinthGeo, tileGeo, slabGeo, petalGeo, torusGeo],
  );
  const torusUniforms = useMemo(
    () => ({ uTime: { value: 0 }, uK: { value: 0 }, uColor: { value: GOLD.clone() } }),
    [],
  );
  const screenUniforms = useMemo(() => ({ uTime: { value: 0 }, uK: { value: 0 }, uLine: { value: LINE.clone() } }), []);
  const coneUniforms = useMemo(
    () => WORK.map(() => ({ uK: { value: 0 }, uColor: { value: new THREE.Color("#E8C9A8") } })),
    [],
  );

  // the lattice: 4 layers × 9 nodes, every edge between neighbouring layers
  const lattice = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let l = 0; l < 4; l++)
      for (let j = 0; j < 9; j++)
        pts.push(new THREE.Vector3((l - 1.5) * 0.24, ((j % 3) - 1) * 0.17, (Math.floor(j / 3) - 1) * 0.17));
    const seg: number[] = [];
    for (let l = 0; l < 3; l++)
      for (let a = 0; a < 9; a++)
        for (let b = 0; b < 9; b++) {
          const p = pts[l * 9 + a];
          const q = pts[(l + 1) * 9 + b];
          seg.push(p.x, p.y, p.z, q.x, q.y, q.z);
        }
    const edges = new THREE.BufferGeometry();
    edges.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3));
    return { pts, edges };
  }, []);
  useEffect(() => () => lattice.edges.dispose(), [lattice]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tint = useMemo(() => new THREE.Color(), []);

  useFrame((state, d) => {
    const g = group.current;
    if (!g) return;
    const here = world.progress.work.get() > 0.05;
    k.current = THREE.MathUtils.damp(k.current, here ? 1 : 0, here ? 1.1 : 3.5, d);
    g.visible = k.current > 0.002;
    if (!g.visible) return;
    const kk = k.current;
    const t = state.clock.elapsedTime;
    const f = THREE.MathUtils.clamp(world.workFocus.get(), 0, N);
    // AruVindu holds the front at focus 0; the arc reads one step behind it
    const leadK = 1 - smooth(f, 0, 1);
    const fa = f - 1;
    const wide = size.width / size.height > 1.1;
    const halfW = state.viewport.getCurrentViewport(state.camera, new THREE.Vector3(0, 0, 0)).width / 2;
    const ease = kk * kk * (3 - 2 * kk);

    // v37 — the gallery's window, latched while the room is leaving
    const L = stage.current;
    if (here) {
      L.on = WORK_STAGE.on;
      if (WORK_STAGE.on) {
        L.x = WORK_STAGE.x;
        L.y = WORK_STAGE.y;
        L.width = WORK_STAGE.width;
        L.height = WORK_STAGE.height;
        L.pitch = WORK_STAGE.pitch;
      }
    }
    const staged = L.on;
    // window and slide pitch in world units at the group's plane (z 0 — the
    // HomeScene / GateDoor fraction→world precedent)
    const vp = state.viewport;
    const winH = L.height * vp.height;
    const winW = L.width * vp.width;
    const pitchW = L.pitch * vp.width;
    // 1.45 = the tallest piece above its plinth (Sapien, 1.04) + 0.3 of
    // plinth + air; 1.4 = the torus's width
    const s = Math.min((winH * 0.92) / 1.45, (winW * 0.9) / 1.4);
    const topY = (0.5 - L.y) * vp.height - winH / 2 + 0.3 * s; // the plinth-top line
    const D = state.camera.position.z;
    const gx = (L.x - 0.5) * vp.width; // the window's centre, off the camera's axis
    // no Bloom below the full tier: the additive pieces need a little more
    const lift = staged && world.tier !== "full" ? 1.7 : 1;

    if (staged) {
      g.position.set(gx, topY - PLINTH.h * s - (1 - ease) * 3, 0);
      g.scale.setScalar(s);
      g.rotation.y = 0;
    } else {
      // the gallery sits right of the project column; it rises in and sinks out
      // (first pass sat at ×1.15, z 0 — the pieces read as toys across a hall)
      g.position.set(wide ? halfW * 0.36 : 0, (wide ? -2.05 : -1.1) - (1 - ease) * 3, wide ? 1.4 : -0.6);
      g.scale.setScalar(wide ? 1.6 : 1.0);
      // it leans a little toward your attention (never spins on its own)
      g.rotation.y = THREE.MathUtils.damp(g.rotation.y, world.pointer.x.get() * 0.12, 3, d);
    }

    // the arc turns so the focused piece stands front
    for (let i = 0; i < N; i++) {
      const p = plinths.current[i];
      if (!p) continue;
      const cone = cones.current[i];
      if (staged) {
        // u slides of travel from the front. The arc still gives depth and
        // yaw; x (and the y that keeps the plinth-top line level) are solved
        // so the PROJECTED position is exactly u slides from the window.
        const u = i - fa;
        const a = THREE.MathUtils.clamp(u, -2.4, 2.4) * STEP;
        const zl = (Math.cos(a) - 1) * R;
        // k un-does the perspective shrink at this depth. The window is not
        // always on the camera's axis (tablets: it sits left of centre), so
        // the group's own x has to go through the same correction.
        const k = (D - zl * s) / D;
        p.position.set(((gx + u * pitchW) * k - gx) / s, (-topY * zl) / D, zl);
        p.rotation.y = a * 0.6;
        p.scale.setScalar(1);
        p.visible = Math.abs(u) <= 1.6;
        if (cone) {
          // the spot's apex meets the window's top edge
          const h = THREE.MathUtils.clamp(winH / s - 0.7, 0.5, 2.3);
          cone.scale.set(0.78, h / 2.3, 0.78);
          cone.position.y = PLINTH.h + 0.4 + h / 2;
        }
      } else {
        const a = (i - fa) * STEP;
        p.position.set(Math.sin(a) * R, 0, Math.cos(a) * R - R);
        p.rotation.y = a * 0.6;
        // the arc's far side is never meant to be seen — it used to show
        // through behind the front piece (Buddhi's lattice inside the torus)
        const near = 1 - smooth(Math.abs(a), 1.45, 1.85);
        p.scale.setScalar(Math.max(near, 0.0001));
        p.visible = near > 0.002;
        if (cone) {
          cone.scale.set(1, 1, 1);
          cone.position.y = PLINTH.h + 1.55;
        }
      }
      const focus = 1 - smooth(Math.abs(i - fa), 0, 1);
      const cm = coneMats.current[i];
      if (cm) cm.uniforms.uK.value = kk * (0.03 + 0.11 * focus) * lift;
      const sm = statusMats.current[i];
      if (sm) {
        const building = WORK[i].status === "building";
        const breath = building ? 0.55 + 0.45 * Math.sin((t * Math.PI * 2) / 3.2) : 0.8;
        sm.opacity = kk * (0.25 + 0.55 * focus) * breath;
      }
    }

    // TERMINAL — the quiet line drifts
    if (screenMat.current) {
      screenMat.current.uniforms.uTime.value = t;
      screenMat.current.uniforms.uK.value = kk;
    }
    // TOOLS — the tiles breathe as one wave
    const tl = tiles.current;
    if (tl) {
      for (let i = 0; i < 9; i++) {
        const x = (i % 3) - 1;
        const z = Math.floor(i / 3) - 1;
        dummy.position.set(x * 0.21, 0.04 * Math.sin(t * 1.4 - (x + z) * 0.9), z * 0.21);
        dummy.rotation.set(0, 0.25 * Math.sin(t * 0.5 + i), 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        tl.setMatrixAt(i, dummy.matrix);
      }
      tl.instanceMatrix.needsUpdate = true;
      // staged, the window sits near eye level and the 3×3 grid would be
      // seen edge-on as one row: tip it toward the visitor
      tl.rotation.x = staged ? 0.5 : 0;
    }
    // SAPIEN — the mirror's light follows the visitor's cursor
    if (mirrorLight.current) {
      mirrorLight.current.position.x = THREE.MathUtils.damp(mirrorLight.current.position.x, world.pointer.x.get() * 0.26, 4, d);
      mirrorLight.current.position.y = THREE.MathUtils.damp(mirrorLight.current.position.y, world.pointer.y.get() * 0.36, 4, d);
    }
    if (mirrorLightMat.current) mirrorLightMat.current.opacity = kk * 0.55;
    // BUDDHI — one signal, four hops, nothing lit along the way
    const nm = nodes.current;
    if (nm) {
      const cycle = 3.6;
      const cyc = Math.floor(t / cycle);
      const ph = (t % cycle) / cycle; // 0..1
      const hop = Math.min(3, Math.floor(ph * 5)); // layers 0..3, then a rest
      const active = ph < 0.8 ? hop : -1;
      for (let i = 0; i < 36; i++) {
        const layer = Math.floor(i / 9);
        const pick = Math.floor(hash(cyc * 7 + layer * 13) * 9);
        const lit = layer === active && i % 9 === pick;
        dummy.position.copy(lattice.pts[i]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(lit ? (layer === 3 ? 2.4 : 1.8) : 1);
        dummy.updateMatrix();
        nm.setMatrixAt(i, dummy.matrix);
        nm.setColorAt(i, lit ? tint.setRGB(1, 0.82, 0.5) : tint.setRGB(0.32, 0.3, 0.28));
      }
      nm.instanceMatrix.needsUpdate = true;
      if (nm.instanceColor) nm.instanceColor.needsUpdate = true;
    }
    // staged, the plates are the floor: the plane's far edge would draw a
    // hard horizon across the window's foot and grey the lead's text
    if (floorMat.current) floorMat.current.opacity = staged ? 0 : kk;

    // ARUVINDU — front and full at focus 0; risen into the sky after
    const ld = lead.current;
    if (ld) {
      const up = 1 - leadK;
      if (staged) {
        // front: the window's centre, as large as the window allows; then
        // it parks at the window's top corner (local units inside the group)
        const big = Math.min(1.25, (winW * 0.86) / (1.44 * s));
        const frontY = PLINTH.h - 0.3 + winH / (2 * s);
        const skyX = winW / (2 * s) - 0.24;
        const skyY = PLINTH.h - 0.3 + winH / s - 0.22;
        ld.position.set(skyX * up, THREE.MathUtils.lerp(frontY, skyY, up), THREE.MathUtils.lerp(0.15, 0, up));
        ld.scale.setScalar(THREE.MathUtils.lerp(big, 0.26, up));
      } else {
        ld.position.lerpVectors(LEAD_FRONT, LEAD_SKY, up);
        ld.scale.setScalar(THREE.MathUtils.lerp(1, 0.42, up));
      }
      const breath = 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 6); // the site's 6s breath
      const lt = lotus.current;
      if (lt) {
        for (let j = 0; j < PETALS; j++) {
          const inner = j >= 8;
          const yaw = ((j % 8) + (inner ? 0.5 : 0)) * ((Math.PI * 2) / 8);
          const tilt = inner ? 0.95 + 0.22 * breath : 0.3 + 0.18 * breath;
          dummy.position.set(0, 0, 0);
          dummy.rotation.set(-tilt, yaw, 0, "YXZ");
          dummy.scale.setScalar(inner ? 0.78 : 1);
          dummy.updateMatrix();
          lt.setMatrixAt(j, dummy.matrix);
        }
        lt.instanceMatrix.needsUpdate = true;
      }
      const soft = kk * (1 - 0.62 * up);
      if (lotusMat.current) lotusMat.current.opacity = 0.5 * soft;
      if (torusMat.current) {
        torusMat.current.uniforms.uTime.value = t;
        torusMat.current.uniforms.uK.value = soft * lift;
      }
      if (haloMat.current) haloMat.current.opacity = Math.min(1, kk * (0.42 + 0.12 * breath) * (lift > 1 ? 1.35 : 1));
    }
    // staged there is no floor for the pool to lie on (and it would smear
    // across the lead's own text)
    if (poolMat.current) poolMat.current.opacity = staged ? 0 : kk * leadK * 0.22;
  });

  // each piece, sitting on its plinth's top (local y = PLINTH.h)
  const piece = (i: number) => {
    const top = PLINTH.h;
    if (i === 0)
      return (
        <group position={[0, top + 0.5, 0]} rotation={[-0.08, 0, 0]}>
          <mesh geometry={slabGeo}>
            <meshStandardMaterial color="#14161A" roughness={0.18} metalness={0.4} envMapIntensity={0.9} />
          </mesh>
          <mesh position={[0, 0, 0.019]}>
            <planeGeometry args={[0.86, 0.54]} />
            <shaderMaterial
              ref={screenMat}
              vertexShader={QUAD_VERT}
              fragmentShader={SCREEN_FRAG}
              uniforms={screenUniforms}
              transparent
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, -0.42, -0.02]}>
            <cylinderGeometry args={[0.012, 0.016, 0.26, 10]} />
            <meshStandardMaterial color="#8A7D6C" metalness={0.8} roughness={0.45} envMapIntensity={0.6} />
          </mesh>
        </group>
      );
    if (i === 1)
      return (
        <group position={[0, top + 0.2, 0]}>
          <instancedMesh ref={tiles} args={[undefined, undefined, 9]} geometry={tileGeo} frustumCulled={false}>
            <meshStandardMaterial
              color="#C9D3DE"
              roughness={0.12}
              metalness={0.1}
              transparent
              opacity={0.72}
              emissive="#3A4A5E"
              emissiveIntensity={0.35}
              envMapIntensity={1.1}
            />
          </instancedMesh>
        </group>
      );
    if (i === 2)
      return (
        <group position={[0, top + 0.56, 0]}>
          {/* the mirror: env reflections; the light in it follows you */}
          <mesh>
            <planeGeometry args={[0.62, 0.9]} />
            <meshStandardMaterial color="#9AA4AE" metalness={1} roughness={0.07} envMapIntensity={1.25} />
          </mesh>
          <mesh ref={mirrorLight} position={[0, 0, 0.01]}>
            <planeGeometry args={[0.34, 0.34]} />
            <meshBasicMaterial
              ref={mirrorLightMat}
              map={glow}
              color={GOLD.clone().multiplyScalar(0.75)}
              transparent
              opacity={0}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          {/* the frame */}
          {[
            [0, 0.465, 0.68, 0.03],
            [0, -0.465, 0.68, 0.03],
            [0.325, 0, 0.03, 0.96],
            [-0.325, 0, 0.03, 0.96],
          ].map(([x, y, w, h], j) => (
            <mesh key={j} position={[x, y, 0.005]}>
              <boxGeometry args={[w, h, 0.03]} />
              <meshStandardMaterial color="#6E6152" metalness={0.75} roughness={0.42} envMapIntensity={0.6} />
            </mesh>
          ))}
        </group>
      );
    return (
      <group position={[0, top + 0.42, 0]} rotation={[0, 0.35, 0]}>
        <lineSegments geometry={lattice.edges}>
          <lineBasicMaterial color="#5E6A7A" transparent opacity={0.22} depthWrite={false} />
        </lineSegments>
        <instancedMesh ref={nodes} args={[undefined, undefined, 36]} frustumCulled={false}>
          <sphereGeometry args={[0.022, 12, 12]} />
          <meshBasicMaterial toneMapped={false} />
        </instancedMesh>
      </group>
    );
  };

  return (
    <group ref={group} visible={false}>
      {/* the gallery floor — polished, its edges dissolving into the room */}
      <mesh position={[0, 0, -R * 0.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[14, 10]} />
        {/* deep polished stone — at env 0.55 / metal 0.25 it mirrored the dusk
            sky and read as a pale lavender disc */}
        <meshStandardMaterial
          ref={floorMat}
          color="#0A0908"
          // matte on purpose: the camera skims this floor at ~10°, where
          // Fresnel specular approaches 1 — at roughness 0.42 the grazing
          // sheen of the key light read as a pale lavender disc (measured:
          // the material itself was already near-black)
          roughness={0.95}
          metalness={0}
          envMapIntensity={0.1}
          alphaMap={glow}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
      {/* AruVindu: the Bindu, the lotus, the torus — no plinth; it floats */}
      {/* tilted toward you: edge-on, the torus read as a flat coil */}
      <group ref={lead} position={LEAD_FRONT.toArray()} rotation={[0.42, 0, 0]}>
        <mesh>
          <sphereGeometry args={[0.045, 20, 20]} />
          <meshBasicMaterial color={GOLD.clone().multiplyScalar(2.2)} toneMapped={false} />
        </mesh>
        <sprite scale={[0.72, 0.72, 1]}>
          <spriteMaterial
            ref={haloMat}
            map={glow}
            color={GOLD.clone().multiplyScalar(0.6)}
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
        <instancedMesh ref={lotus} args={[undefined, undefined, PETALS]} geometry={petalGeo} position={[0, -0.05, 0]} frustumCulled={false}>
          <meshStandardMaterial
            ref={lotusMat}
            color="#E9DCC8"
            roughness={0.3}
            metalness={0}
            emissive="#C9955A"
            emissiveIntensity={0.14}
            envMapIntensity={0.8}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </instancedMesh>
        <mesh geometry={torusGeo} scale={[1, 0.72, 1]} position={[0, -0.02, 0]}>
          <shaderMaterial
            ref={torusMat}
            vertexShader={CONE_VERT}
            fragmentShader={TORUS_FRAG}
            uniforms={torusUniforms}
            transparent
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
      {/* its light on the floor while it holds the front */}
      <mesh position={[0, 0.004, 0.15]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.6, 1.6]} />
        <meshBasicMaterial
          ref={poolMat}
          map={glow}
          color={GOLD.clone().multiplyScalar(0.45)}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <group ref={arc}>
        {WORK.map((w, i) => (
          <group
            key={w.name}
            ref={(el) => {
              plinths.current[i] = el;
            }}
          >
            <mesh geometry={plinthGeo} position={[0, PLINTH.h / 2, 0]}>
              <meshStandardMaterial color="#2B2825" roughness={0.62} metalness={0.05} envMapIntensity={0.5} />
            </mesh>
            {/* the status line at the plinth's lip: live green while building */}
            <mesh position={[0, PLINTH.h + 0.004, PLINTH.d / 2 + 0.002]}>
              <planeGeometry args={[PLINTH.w * 0.7, 0.008]} />
              <meshBasicMaterial
                ref={(m) => {
                  statusMats.current[i] = m;
                }}
                color={w.status === "building" ? NOW : GOLD.clone().multiplyScalar(0.8)}
                transparent
                opacity={0}
                depthWrite={false}
              />
            </mesh>
            {/* the spot from above */}
            <mesh
              ref={(el) => {
                cones.current[i] = el;
              }}
              position={[0, PLINTH.h + 1.55, 0]}
            >
              <coneGeometry args={[0.55, 2.3, 32, 1, true]} />
              <shaderMaterial
                ref={(m) => {
                  coneMats.current[i] = m;
                }}
                vertexShader={CONE_VERT}
                fragmentShader={CONE_FRAG}
                uniforms={coneUniforms[i]}
                transparent
                depthWrite={false}
                side={THREE.DoubleSide}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
            {piece(i)}
          </group>
        ))}
      </group>
    </group>
  );
}
