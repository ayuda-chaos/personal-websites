"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useWorld } from "../WorldProvider";
import { COLOR_ACCENT } from "../constants";
import { glowTexture } from "./SkyScene";

// world · body · thoughts · awareness — outermost to innermost, matching MIND.rings
const RADII = [3.4, 2.55, 1.7, 0.85];
// awareness dropped 0.7 → 0.58: at 0.7 the gold innermost shell filled the
// frame as one solid egg while you crossed it
const OPACITY = [0.3, 0.42, 0.55, 0.58];
// The traversal warms as you go in — the world is cool slate, awareness is
// nearly gold: the site's thesis (cool infinite medium, warm human core) at
// body scale. Monochrome clay was the "dull" read.
const SHELL_COLORS = ["#7C8BA6", "#A98169", COLOR_ACCENT, "#D99A5F"];
// hearth gold — the same light the house windows burn with; ×2.5 into HDR so
// only the ember blooms at the high threshold
const GOLD = "#E9C27E";
const EMBER = new THREE.Color(GOLD).multiplyScalar(2.5);

// ── the brain ────────────────────────────────────────────────────
// The four membranes live INSIDE a real brain (public/models/brain.glb —
// CC BY 4.0, see public/models/SOURCES.md, attribution required). The model is
// normalised to a unit longest axis by scripts/convert-brain.mjs, so the scene
// owns the world size here and nowhere else.
//
// Bloom safety: the tissue is a plain lit material under the 0.8 threshold — no
// toneMapped={false}, no colour above 1 — and the membrane is the same
// low-opacity additive accent the four shells already pass with. The ember stays
// the only designated bright in this room.
const BRAIN_URL = "/models/brain.glb";
const BRAIN_SCALE = 5.4;
// normalised bounds are 0.771 × 0.930 × 1.000 (ear-to-ear × up × front-to-back).
// Turned nearly broadside: head-on, a brain is an unreadable lump — the lateral
// view is the one everybody recognises. (The group keeps turning slowly on top
// of this, so it is a starting angle, not a fixed pose.)
const BRAIN_ROT: [number, number, number] = [0, -1.3, 0];
// Low on purpose. DoubleSide additive over ~40k folded triangles stacks every
// gyrus a viewing ray crosses — at 0.22 the whole organ blew out to one orange
// mass and swallowed the rings. This is an x-ray, not a lamp.
const BRAIN_GLOW = 0.085;
const TISSUE = "#A8705A"; // warm clay-pink, every channel ≤ 0.66
const TISSUE_OPACITY = 0.7;
// the rings shrink to sit inside it — one scale, so RADII/OPACITY/the breath
// maths and the ember all stay exactly as they were
const RING_SCALE = 0.5;
// travel used to end at 10.3 (0.7 from the camera, just inside the 0.85 shell);
// at RING_SCALE that shell is 0.425, so the end moves in to stay inside it
const TRAVEL_Z = 10.65;

// The cortex dissolves as you cross it — derived, not guessed: broadside its
// front surface sits at travel·TRAVEL_Z + 2.08 and meets the camera at
// travel ≈ 0.84; edge-on (2.7 deep, half a turn later) at travel ≈ 0.78, which
// smooth(p, 0.28, 0.78) reaches at p ≈ 0.62. Take the earlier one so the fade is
// never caught short, and re-derive if BRAIN_SCALE or TRAVEL_Z moves.
const CROSS = [0.44, 0.62] as const;

const smooth = (v: number, a: number, b: number) => {
  const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// shared edge-fade window — shells never glow behind neighboring sections
const sceneFade = (p: number) => smooth(p, 0.12, 0.28) * (1 - smooth(p, 0.78, 0.88));

// the brain's own extra term: full presence through "world" and "body", gone
// before "thoughts" — you leave the body behind
const crossing = (p: number) => 1 - smooth(p, CROSS[0], CROSS[1]);

const VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uPower;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), uPower);
    gl_FragColor = vec4(uColor * (0.85 + fr), fr * uOpacity);
  }
`;

/**
 * One membrane. Pass `geometry` to hang the same fresnel on something that isn't
 * a sphere — the brain uses it, and inherits the narrow-viewport cap, the edge
 * fade and the stillness kill for free. `fade` is an extra per-shell term.
 */
function Shell({
  radius,
  opacity,
  color = COLOR_ACCENT,
  power = 2.2,
  geometry,
  fade,
}: {
  radius: number;
  opacity: number;
  color?: string;
  // higher = tighter silhouette; the brain passes 3.2 so the sulci etch
  // instead of hazing
  power?: number;
  geometry?: THREE.BufferGeometry;
  fade?: (p: number) => number;
}) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const world = useWorld();
  const size = useThree((s) => s.size);
  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: 0 },
      uPower: { value: power },
    }),
    [color, power],
  );
  useFrame(() => {
    const p = world.progress.mind.get();
    // narrow viewports put the shells under the intro text — keep them quiet there
    const cap = size.width / size.height > 1.1 ? 1 : 0.5;
    // attending quiets the world: while the account is open (stillness → 1),
    // the shells fade fully OUT — they keep traveling with scroll, and even a
    // dim membrane sweeping the camera reads as flashing behind the text
    // (2026-07-11 owner report). Never partial here.
    const quiet = 1 - world.stillness.get();
    if (mat.current) {
      mat.current.uniforms.uOpacity.value =
        opacity * cap * sceneFade(p) * quiet * (fade ? fade(p) : 1);
    }
  });
  return (
    <mesh scale={radius} frustumCulled={false} geometry={geometry}>
      {!geometry && <sphereGeometry args={[1, 48, 48]} />}
      <shaderMaterial
        ref={mat}
        vertexShader={VERT}
        fragmentShader={FRAG}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

// ── the firing cortex ────────────────────────────────────────────
// ~140 points sampled from the brain's own vertices, each blinking with a
// sharp attack and slow decay on its own rhythm — the chatter of the body.
// They fade with crossing(p) exactly like the tissue: the deeper you travel,
// the quieter the brain, until only the still gold ember is left. Kept well
// under the Bloom threshold — the ember stays this room's only designated
// bright.
const SYNAPSES = 140;
const SYNAPSE_COLOR = "#E8C9A8";

function Synapses({ geometry }: { geometry: THREE.BufferGeometry }) {
  const world = useWorld();
  const size = useThree((s) => s.size);
  const inst = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => {
    const pos = geometry.attributes.position;
    const stride = Math.max(1, Math.floor(pos.count / SYNAPSES));
    // deterministic hash, not Math.random — render must be pure (lint-enforced),
    // and the GroundsScene jitter() precedent
    const hash = (n: number) => {
      const s = Math.sin(n * 12.9898) * 43758.5453;
      return s - Math.floor(s);
    };
    return Array.from({ length: SYNAPSES }, (_, i) => ({
      p: new THREE.Vector3().fromBufferAttribute(pos, (i * stride) % pos.count),
      phase: hash(i + 1) * Math.PI * 2,
      speed: 0.7 + hash(i + 101) * 1.5,
    }));
  }, [geometry]);
  const scratch = useMemo(
    () => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3() }),
    [],
  );

  useFrame((state) => {
    const mesh = inst.current;
    if (!mesh) return;
    const p = world.progress.mind.get();
    const cap = size.width / size.height > 1.1 ? 1 : 0.5;
    const fade =
      sceneFade(p) * (1 - world.stillness.get()) * crossing(p) * cap;
    (mesh.material as THREE.MeshBasicMaterial).opacity = fade;
    mesh.visible = fade > 0.01;
    if (!mesh.visible) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < SYNAPSES; i++) {
      const seed = seeds[i];
      // pow(sin)⁹ — mostly dark, then a blip: firing, not twinkling. Small on
      // purpose: big soft dots read as bubbles, the owner-rejected register.
      const fire = Math.pow(Math.max(0, Math.sin(t * seed.speed + seed.phase)), 9);
      const sc = 0.002 + 0.008 * fire;
      scratch.m.compose(seed.p, scratch.q, scratch.s.setScalar(sc));
      mesh.setMatrixAt(i, scratch.m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={inst} args={[undefined, undefined, SYNAPSES]} frustumCulled={false} visible={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial
        color={SYNAPSE_COLOR}
        transparent
        opacity={0}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </instancedMesh>
  );
}

/**
 * The organ the layers sit in: real anatomy, wearing the room's own fresnel so
 * every sulcus lights at its silhouette, over dim lit tissue so it reads as a
 * body and not a hologram. Both fade as the camera crosses the cortex.
 */
function Brain() {
  const world = useWorld();
  const size = useThree((s) => s.size);
  const { scene } = useGLTF(BRAIN_URL);
  const tissue = useRef<THREE.MeshStandardMaterial>(null);
  const geometry = useMemo(
    () => (scene.getObjectByProperty("isMesh", true) as THREE.Mesh | undefined)?.geometry,
    [scene],
  );

  useFrame(() => {
    if (!tissue.current) return;
    const p = world.progress.mind.get();
    const cap = size.width / size.height > 1.1 ? 1 : 0.5;
    tissue.current.opacity =
      TISSUE_OPACITY * cap * sceneFade(p) * (1 - world.stillness.get()) * crossing(p);
  });

  if (!geometry) return null;
  return (
    <group scale={BRAIN_SCALE} rotation={BRAIN_ROT}>
      <Shell radius={1} opacity={BRAIN_GLOW} power={3.2} geometry={geometry} fade={crossing} />
      {world.tier === "full" && (
        <>
          {/* renderOrder −1 draws the tissue before the additive rings, so they
              glow THROUGH the cortex instead of being painted over by it */}
          <mesh geometry={geometry} renderOrder={-1} frustumCulled={false}>
            <meshStandardMaterial
              ref={tissue}
              color={TISSUE}
              roughness={0.72}
              metalness={0}
              envMapIntensity={0.9}
              transparent
              opacity={0}
              depthWrite={false}
              dithering
            />
          </mesh>
          <Synapses geometry={geometry} />
          {/* the room's own light is pinned near-black, so the brain brings its
              own — the HomeScene precedent. A light under an invisible parent is
              skipped by projectObject, so it can never leak into another room.
              Warm key + cool rim from behind: the gyri read as depth instead of
              one flat-lit mass. */}
          <directionalLight position={[0.6, 0.7, 0.9]} intensity={1.1} color="#E8C9A8" />
          <directionalLight position={[-0.8, -0.2, -0.7]} intensity={0.4} color="#8FA3C8" />
        </>
      )}
    </group>
  );
}

/** True once the Mind room has actually been opened — the 700 KB brain is never
 *  fetched for a visitor who doesn't go there. Set from a subscription callback,
 *  never synchronously in an effect body (react-hooks forbids it). */
function useMindOpened() {
  const world = useWorld();
  const [opened, setOpened] = useState(() => world.progress.mind.get() > 0.01);
  useEffect(() => {
    if (opened) return;
    return world.progress.mind.on("change", (v) => {
      if (v > 0.01) setOpened(true);
    });
  }, [world, opened]);
  return opened;
}

/**
 * Ten days, made spatial: four nested membranes — the world, the body,
 * thoughts, awareness — burning inside a real brain. Scroll carries you inward;
 * the cortex dissolves as you cross it, each shell sweeps past, and you end just
 * inside the last one with the innermost thing glowing ahead.
 */
export function MindScene() {
  const world = useWorld();
  const group = useRef<THREE.Group>(null);
  const ember = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Sprite>(null);
  const ring = useRef<THREE.Mesh>(null);
  const size = useThree((s) => s.size);
  const opened = useMindOpened();
  const glow = useMemo(() => glowTexture(), []);

  useFrame((state, d) => {
    const g = group.current;
    if (!g) return;
    const p = world.progress.mind.get();
    const on = p > 0.1 && p < 0.9;
    g.visible = on;
    if (!on) return;

    const wide = size.width / size.height > 1.1;
    const travel = smooth(p, 0.28, 0.78);
    // the layers come to meet you; you end just inside "awareness".
    // x is frustum-relative, not a constant: the brain's broadside half-width
    // is ~2.7 world, and at a fixed 2.3 its left lobe slid under the intro
    // card on wide screens (owner report) — the v14 scene-vs-DOM lesson.
    const halfW = state.viewport.width / 2;
    g.position.set((wide ? halfW * 0.5 : 0) * (1 - travel * 0.85), wide ? 0 : -0.7, travel * TRAVEL_Z);
    // no idle rotation (owner: fixed but flexible) — the brain holds its pose
    // until dragged (Mind.tsx writes mindSpin, the earthSpin pattern) and
    // stays where you leave it
    const snap = 3 + world.mindSpin.dragging.get() * 9; // tighter under the finger
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, world.mindSpin.y.get(), snap, d);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, world.mindSpin.x.get(), snap, d);

    // the innermost thing breathes (6s, matching .animate-soft-breath);
    // it rests fully while the account is read — no pulsing behind the text
    const breath = 1 + Math.sin((state.clock.elapsedTime * Math.PI * 2) / 6) * 0.18;
    const fade = sceneFade(p) * (1 - world.stillness.get());
    if (ember.current) {
      ember.current.scale.setScalar(breath);
      (ember.current.material as THREE.MeshBasicMaterial).opacity = fade;
    }
    if (halo.current) {
      halo.current.scale.setScalar(breath * 0.7);
      (halo.current.material as THREE.SpriteMaterial).opacity = 0.5 * fade;
    }
    // the breath, made visible: a thin ring swelling on the same 6s rhythm.
    // It faces the viewer — riding the group's slow spin turned it into a
    // near-invisible edge-on ellipse.
    if (ring.current) {
      ring.current.scale.setScalar(1.6 + (breath - 1) * 10);
      ring.current.lookAt(state.camera.position);
      (ring.current.material as THREE.MeshBasicMaterial).opacity =
        (0.42 - (breath - 1) * 1.4) * fade;
    }
  });

  return (
    <group ref={group} visible={false}>
      {/* the boundary is local: only the brain suspends, so the layers keep
          rendering while the model loads */}
      {opened && (
        <Suspense fallback={null}>
          <Brain />
        </Suspense>
      )}
      <group scale={RING_SCALE}>
        {RADII.map((r, i) => (
          <Shell key={r} radius={r} opacity={OPACITY[i]} color={SHELL_COLORS[i]} />
        ))}
        {/* small hot core + wide halo reads as light; the old equal-sized pair
            read as a matte ball */}
        <mesh ref={ember}>
          <sphereGeometry args={[0.055, 24, 24]} />
          <meshBasicMaterial color={EMBER} toneMapped={false} transparent />
        </mesh>
        {/* soft radial sprite, not a sphere — a solid ball at low opacity
            reads as a hard-edged matte disc, the old "dead planet" */}
        <sprite ref={halo} scale={0}>
          <spriteMaterial
            map={glow}
            color={GOLD}
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
        <mesh ref={ring}>
          <ringGeometry args={[0.155, 0.165, 64]} />
          <meshBasicMaterial
            color={GOLD}
            toneMapped={false}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}

// fetch the brain as soon as the chunk lands — it is small (meshopt ~260K)
// and the room may open before its own suspense finishes
useGLTF.preload(BRAIN_URL);
