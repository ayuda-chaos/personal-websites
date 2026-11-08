"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useWorld } from "../WorldProvider";
import { COLOR_ACCENT } from "../constants";
import { glowTexture } from "./SkyScene";
import { MIND } from "@/lib/content";

/**
 * v35 — THE VIPASSANA BODY SCAN (owner: "design a 3d fully for mind section
 * more advancely"; he chose the body scan). A seated meditator made of light
 * — public/models/meditator.glb, OWN WORK (scripts/build-meditator.mjs, an
 * SDF figure in lotus, meshed by marching cubes) — sits inside the room's four
 * layers, with the real brain (CC BY 4.0, public/models/SOURCES.md) glowing
 * in its glass head. ONE input, `world.mindScan` (0→1 over Mind.tsx's sticky
 * stage — a LOCAL scroll, because `progress.mind` only ever reached
 * ≈0.29→0.75 and the camera never entered "awareness"):
 *
 *   0.00–0.22  the world      — the figure breathes inside the four shells
 *   0.22–0.52  the body       — a gold scan band sweeps crown → feet; glints
 *                               flicker on the surface where it passes, and
 *                               what it has passed settles warm and calm
 *   0.52–0.76  thoughts       — words drift off the head and DISSOLVE when
 *                               your cursor reaches them (attention lets them
 *                               go); the brain's synapses fire
 *   0.76–1.00  awareness      — all of it quiets; the layers come to meet you
 *                               and you arrive INSIDE the last one, at the
 *                               heart, where the gold ember breathes
 *
 * Laws kept: drag turns the figure (mindSpin, never idle rotation);
 * quiet = 1 − stillness is a total fade; the ember is the room's only Bloom
 * bright; tiny glints only (no "bubbles"); no gl_Points; no Math.random in
 * render; presence = progress.mind > 0.05 (0 = off stage), in 1.1 / out 3.5.
 */

// the layers, outermost → innermost (MIND.rings), concentric at the HEART,
// in world units — awareness is wider than the travel's end distance, so you
// finish inside it (the bug the old travel never fixed)
const RADII = [3.4, 2.4, 1.55, 1.15];
const OPACITY = [0.26, 0.34, 0.42, 0.5];
const SHELL_COLORS = ["#7C8BA6", "#A98169", COLOR_ACCENT, "#D99A5F"];
const GOLD = "#E9C27E";
const EMBER = new THREE.Color(GOLD).multiplyScalar(2.5);
const FIGURE_URL = "/models/meditator.glb";
const BRAIN_URL = "/models/brain.glb";
// the figure is baked with seated height 1; the scene owns its world size
const FIG = 4.2;
const FIG_NARROW = 3.1;
// from build-meditator's SDF: head centre / heart, figure-local (height 1).
// The scene re-derives them from the mesh's own top vertex at load.
const HEAD_DROP = 0.12; // head centre below the crown
const HEART_DROP = 0.425; // heart below the crown
const END_DIST = 0.95; // camera ↔ heart at the end of the scan (< RADII[3])
const CAMERA_Z = 11;
const GLINTS = 220;
const THOUGHT_COUNT = MIND.thoughts.length;

const smooth = (v: number, a: number, b: number) => {
  const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
// the four phases, as windows over the scan
const phase = {
  scanY: (s: number) => 1 - smooth(s, 0.24, 0.5), // crown (1) → feet (0)
  scanK: (s: number) => smooth(s, 0.2, 0.26) * (1 - smooth(s, 0.5, 0.56)),
  calm: (s: number) => smooth(s, 0.46, 0.56),
  thoughts: (s: number) => smooth(s, 0.5, 0.58) * (1 - smooth(s, 0.72, 0.8)),
  aware: (s: number) => smooth(s, 0.74, 0.9),
  travel: (s: number) => smooth(s, 0.6, 1.0),
};

// ── the layers (the v18 fresnel, kept) ───────────────────────────────
const SHELL_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const SHELL_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uPower;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    float fr = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vView))), 0.0, 1.0), uPower);
    gl_FragColor = vec4(uColor * (0.85 + fr), fr * uOpacity);
  }
`;

// ── the figure of light ─────────────────────────────────────────────
// glass: a fresnel rim over a faint body, the gold scan band, and the calm
// warmth of what has been scanned. Normal blending (additive over a 30k-tri
// body would blow out), every channel clamped under Bloom.
const FIG_VERT = /* glsl */ `
  uniform float uBreath;
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vLocal;
  void main() {
    vec3 p = position;
    // the breath lives in the chest and belly (6s, the site's rhythm)
    float chest = smoothstep(0.3, 0.44, p.y) * (1.0 - smoothstep(0.6, 0.72, p.y));
    p += normal * chest * uBreath * 0.007;
    vLocal = p;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const FIG_FRAG = /* glsl */ `
  uniform float uScanY;
  uniform float uScanK;
  uniform float uCalm;
  uniform float uAware;
  uniform float uOpacity;
  uniform vec3 uBase;
  uniform vec3 uWarm;
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vLocal;
  void main() {
    float fr = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vView))), 0.0, 1.0), 2.1);
    float dy = (vLocal.y - uScanY) / 0.03;
    float band = exp(-dy * dy) * uScanK;
    // above the band = already observed: warmer, calmer
    float seen = clamp(smoothstep(uScanY - 0.01, uScanY + 0.05, vLocal.y) * uScanK + uCalm, 0.0, 1.0);
    vec3 col = uBase * (0.22 + 0.95 * fr);
    col = mix(col, uWarm * (0.3 + 0.8 * fr), seen * 0.55);
    col += uWarm * band * 1.25;
    // awareness: the whole body rests in one soft warm light
    col = mix(col, uWarm * (0.42 + 0.5 * fr), uAware * 0.6);
    float a = (0.08 + 0.72 * fr + band * 0.7 + seen * 0.06) * uOpacity;
    gl_FragColor = vec4(min(col, vec3(0.78)), clamp(a, 0.0, 1.0));
  }
`;

/** One word, painted on a canvas in the site's display face (Fraunces). */
function wordTexture(word: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const family =
    getComputedStyle(document.documentElement).getPropertyValue("--font-fraunces").trim() || "Georgia";
  ctx.font = `italic 400 64px ${family}, Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(232, 214, 188, 1)";
  ctx.shadowColor = "rgba(233, 194, 126, 0.55)";
  ctx.shadowBlur = 18;
  ctx.fillText(word, 256, 66);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const hash = (n: number) => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

/** The figure, the brain in its head, the glints and the thoughts. Lazy:
 *  suspends on its two GLBs inside MindScene's local Suspense. */
function Meditator({
  k,
  scanRef,
  heartRef,
}: {
  k: React.RefObject<number>;
  scanRef: React.RefObject<number>;
  heartRef: React.RefObject<THREE.Vector3>;
}) {
  const world = useWorld();
  const { scene: figScene } = useGLTF(FIGURE_URL);
  const { scene: brainScene } = useGLTF(BRAIN_URL);
  // bake each mesh's NODE transform into its geometry: the optimizer's
  // meshopt pass quantizes positions and puts the restoring scale + offset
  // on the glTF node — the raw geometry alone rendered the figure ~2× big
  // and low (measured; the legs fell off the frame)
  const baked = (root: THREE.Object3D) => {
    root.updateMatrixWorld(true);
    const m = root.getObjectByProperty("isMesh", true) as THREE.Mesh | undefined;
    return m ? m.geometry.clone().applyMatrix4(m.matrixWorld) : undefined;
  };
  const figGeo = useMemo(() => baked(figScene), [figScene]);
  const brainGeo = useMemo(() => {
    const g = baked(brainScene);
    // the brain was normalised to a unit longest axis — re-centre + re-scale
    // after the bake so `scale={0.15}` below means 0.15 figure units
    if (g) {
      g.computeBoundingBox();
      const c = new THREE.Vector3();
      const sz = new THREE.Vector3();
      g.boundingBox!.getCenter(c);
      g.boundingBox!.getSize(sz);
      g.translate(-c.x, -c.y, -c.z);
      const k = 1 / Math.max(sz.x, sz.y, sz.z);
      g.scale(k, k, k);
    }
    return g;
  }, [brainScene]);
  useEffect(() => () => figGeo?.dispose(), [figGeo]);
  useEffect(() => () => brainGeo?.dispose(), [brainGeo]);
  // the crown is the mesh's top vertex; head + heart hang below it
  const anchors = useMemo(() => {
    const head = new THREE.Vector3(0, 1 - HEAD_DROP, 0);
    const heart = new THREE.Vector3(0, 1 - HEART_DROP, 0);
    if (figGeo) {
      const pos = figGeo.getAttribute("position");
      let top = 0;
      for (let i = 1; i < pos.count; i++) if (pos.getY(i) > pos.getY(top)) top = i;
      head.set(pos.getX(top), 1 - HEAD_DROP, pos.getZ(top));
      heart.set(pos.getX(top), 1 - HEART_DROP, pos.getZ(top) + 0.012);
    }
    return { head, heart };
  }, [figGeo]);
  // the parent's layers + ember + travel all centre on the heart
  useEffect(() => {
    heartRef.current?.copy(anchors.heart);
  }, [anchors, heartRef]);

  const figMat = useRef<THREE.ShaderMaterial>(null);
  const brainMat = useRef<THREE.ShaderMaterial>(null);
  const glints = useRef<THREE.InstancedMesh>(null);
  const synapses = useRef<THREE.InstancedMesh>(null);
  const words = useRef<(THREE.Sprite | null)[]>([]);
  const wordK = useRef<number[]>(MIND.thoughts.map(() => 1));

  const figUniforms = useMemo(
    () => ({
      uBreath: { value: 0 },
      uScanY: { value: 1 },
      uScanK: { value: 0 },
      uCalm: { value: 0 },
      uAware: { value: 0 },
      uOpacity: { value: 0 },
      uBase: { value: new THREE.Color("#8FA3C8") },
      uWarm: { value: new THREE.Color(GOLD) },
    }),
    [],
  );
  const brainUniforms = useMemo(
    () => ({ uColor: { value: new THREE.Color("#D99A5F") }, uOpacity: { value: 0 }, uPower: { value: 2.6 } }),
    [],
  );

  // glint sites on the figure's own surface; synapse sites on the brain's
  const glintSeeds = useMemo(() => {
    if (!figGeo) return [];
    const pos = figGeo.getAttribute("position");
    const stride = Math.max(1, Math.floor(pos.count / GLINTS));
    return Array.from({ length: GLINTS }, (_, i) => ({
      p: new THREE.Vector3().fromBufferAttribute(pos, (i * stride + Math.floor(hash(i) * stride)) % pos.count),
      phase: hash(i + 7) * Math.PI * 2,
      speed: 2.2 + hash(i + 31) * 3,
    }));
  }, [figGeo]);
  const synSeeds = useMemo(() => {
    if (!brainGeo) return [];
    const pos = brainGeo.getAttribute("position");
    const stride = Math.max(1, Math.floor(pos.count / 90));
    return Array.from({ length: 90 }, (_, i) => ({
      p: new THREE.Vector3().fromBufferAttribute(pos, (i * stride) % pos.count),
      phase: hash(i + 101) * Math.PI * 2,
      speed: 0.9 + hash(i + 201) * 1.6,
    }));
  }, [brainGeo]);

  const wordTex = useMemo(() => MIND.thoughts.map(wordTexture), []);
  useEffect(() => () => wordTex.forEach((t) => t.dispose()), [wordTex]);
  const wordSeeds = useMemo(
    () => MIND.thoughts.map((_, i) => ({ a: hash(i + 3) * Math.PI * 2, s: 0.5 + hash(i + 9) * 0.5, o: hash(i + 17) })),
    [],
  );
  const scratch = useMemo(
    () => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), v: new THREE.Vector3() }),
    [],
  );

  useFrame((state) => {
    const kk = k.current ?? 0;
    const s = scanRef.current ?? 0;
    const quiet = 1 - world.stillness.get();
    const vis = kk * quiet;
    const t = state.clock.elapsedTime;
    const breath = Math.sin((t * Math.PI * 2) / 6);
    const scanY = phase.scanY(s);
    const scanK = phase.scanK(s);
    const thoughtsK = phase.thoughts(s);
    const aware = phase.aware(s);

    const fm = figMat.current;
    if (fm) {
      fm.uniforms.uBreath.value = breath;
      fm.uniforms.uScanY.value = scanY;
      fm.uniforms.uScanK.value = scanK;
      fm.uniforms.uCalm.value = phase.calm(s);
      fm.uniforms.uAware.value = aware;
      fm.uniforms.uOpacity.value = vis;
    }
    // the brain glows through the glass head while the thoughts run, then
    // quiets with them
    if (brainMat.current) brainMat.current.uniforms.uOpacity.value = vis * (0.1 + 0.32 * thoughtsK) * (1 - aware * 0.85);

    // glints: only where the band is passing, flickering — sensation, noticed
    const gm = glints.current;
    if (gm) {
      gm.visible = vis * scanK > 0.01;
      if (gm.visible) {
        for (let i = 0; i < glintSeeds.length; i++) {
          const g = glintSeeds[i];
          const near = Math.max(0, 1 - Math.abs(g.p.y - scanY) / 0.06);
          const flick = Math.pow(Math.max(0, Math.sin(t * g.speed + g.phase)), 6);
          scratch.m.compose(g.p, scratch.q, scratch.s.setScalar(0.0035 * near * (0.3 + flick) + 0.0001));
          gm.setMatrixAt(i, scratch.m);
        }
        gm.instanceMatrix.needsUpdate = true;
        (gm.material as THREE.MeshBasicMaterial).opacity = vis * scanK;
      }
    }
    // synapses: the brain's chatter, firing through the thoughts phase
    const sm = synapses.current;
    if (sm) {
      const syn = vis * thoughtsK;
      sm.visible = syn > 0.01;
      if (sm.visible) {
        for (let i = 0; i < synSeeds.length; i++) {
          const g = synSeeds[i];
          const fire = Math.pow(Math.max(0, Math.sin(t * g.speed + g.phase)), 9);
          scratch.m.compose(g.p, scratch.q, scratch.s.setScalar(0.004 + 0.012 * fire));
          sm.setMatrixAt(i, scratch.m);
        }
        sm.instanceMatrix.needsUpdate = true;
        (sm.material as THREE.MeshBasicMaterial).opacity = syn;
      }
    }

    // the thoughts: rise off the head and drift; each DISSOLVES when your
    // cursor reaches it (the observer gesture), then returns a while later
    const px = world.pointer.x.get();
    const py = world.pointer.y.get();
    for (let i = 0; i < THOUGHT_COUNT; i++) {
      const sp = words.current[i];
      if (!sp) continue;
      const w = wordSeeds[i];
      const cyc = (t * 0.045 * (0.7 + w.s * 0.6) + w.o) % 1;
      const r = 0.1 + cyc * 0.42;
      sp.position.set(
        anchors.head.x + Math.cos(w.a + cyc * 1.2) * r,
        anchors.head.y + 0.06 + cyc * 0.34,
        anchors.head.z + Math.sin(w.a + cyc * 1.2) * r * 0.6 + 0.05,
      );
      // where is it on screen? (NDC, the same space as world.pointer)
      sp.getWorldPosition(scratch.v).project(state.camera);
      const dx = scratch.v.x - px;
      const dy = (scratch.v.y - py) * 0.6;
      const touched = Math.hypot(dx, dy) < 0.09;
      wordK.current[i] = THREE.MathUtils.damp(wordK.current[i], touched ? 0 : 1, touched ? 9 : 0.35, 1 / 60);
      const life = Math.sin(Math.PI * cyc); // fades in and out over its drift
      const op = vis * thoughtsK * life * wordK.current[i];
      (sp.material as THREE.SpriteMaterial).opacity = op;
      sp.visible = op > 0.01;
      // figure units (seated height 1): ~0.24 wide, a word's height ≈ an eye
      const sc = (0.055 + 0.015 * w.s) * (1 + (1 - wordK.current[i]) * 0.5);
      sp.scale.set(sc * 4, sc, 1);
    }
  });

  if (!figGeo) return null;
  return (
    <group>
      <mesh geometry={figGeo} frustumCulled={false}>
        <shaderMaterial
          ref={figMat}
          vertexShader={FIG_VERT}
          fragmentShader={FIG_FRAG}
          uniforms={figUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>
      {brainGeo && (
        <group position={anchors.head} scale={0.15} rotation={[0, -1.3, 0]}>
          <mesh geometry={brainGeo} frustumCulled={false}>
            <shaderMaterial
              ref={brainMat}
              vertexShader={SHELL_VERT}
              fragmentShader={SHELL_FRAG}
              uniforms={brainUniforms}
              transparent
              depthWrite={false}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <instancedMesh ref={synapses} args={[undefined, undefined, 90]} frustumCulled={false} visible={false}>
            <sphereGeometry args={[1, 6, 6]} />
            <meshBasicMaterial color="#E8C9A8" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
          </instancedMesh>
        </group>
      )}
      <instancedMesh ref={glints} args={[undefined, undefined, GLINTS]} frustumCulled={false} visible={false}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshBasicMaterial color="#F2D7A0" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </instancedMesh>
      {wordTex.map((tex, i) => (
        <sprite
          key={i}
          ref={(el) => {
            words.current[i] = el;
          }}
          visible={false}
        >
          <spriteMaterial map={tex} transparent opacity={0} depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}

/** True once the Mind room has actually been opened — the figure and brain are
 *  never fetched for a visitor who doesn't go there. Set from a subscription
 *  callback, never synchronously in an effect body (react-hooks forbids it). */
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

export function MindScene() {
  const world = useWorld();
  const size = useThree((s) => s.size);
  const group = useRef<THREE.Group>(null);
  const figure = useRef<THREE.Group>(null);
  const layers = useRef<THREE.Group>(null);
  const ember = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Sprite>(null);
  const ring = useRef<THREE.Mesh>(null);
  const shellMats = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const k = useRef(0);
  const scan = useRef(0);
  const heart = useRef(new THREE.Vector3(0, 1 - HEART_DROP, 0));
  const opened = useMindOpened();
  const glow = useMemo(() => glowTexture(), []);
  useEffect(() => () => glow.dispose(), [glow]);
  const shellUniforms = useMemo(
    () =>
      RADII.map((_, i) => ({
        uColor: { value: new THREE.Color(SHELL_COLORS[i]) },
        uOpacity: { value: 0 },
        uPower: { value: 2.2 },
      })),
    [],
  );

  useFrame((state, d) => {
    const g = group.current;
    if (!g) return;
    // presence: the hub mounts the room exactly while it's on stage
    const here = world.progress.mind.get() > 0.05;
    k.current = THREE.MathUtils.damp(k.current, here ? 1 : 0, here ? 1.1 : 3.5, d);
    g.visible = k.current > 0.002;
    if (!g.visible) return;
    const s = world.mindScan.get();
    scan.current = s;
    const quiet = 1 - world.stillness.get();
    const vis = k.current * quiet;

    const wide = size.width / size.height > 1.1;
    const figScale = wide ? FIG : FIG_NARROW;
    const halfW = state.viewport.getCurrentViewport(state.camera, new THREE.Vector3(0, 0, 0)).width / 2;
    // start: the figure sits right of the intro card; end: its heart at the
    // screen centre, END_DIST from the camera — inside "awareness"
    const tr = phase.travel(s);
    const te = tr * tr * (3 - 2 * tr);
    const h = heart.current;
    const startX = wide ? halfW * 0.4 : 0;
    const startY = -figScale * 0.5 + (wide ? 0 : -0.5);
    const endZ = CAMERA_Z - END_DIST - h.z * figScale;
    // the heart arrives right of the intro card (which stays on the sticky
    // stage), not at screen centre behind it: ~42% of the half-frame at the
    // end distance
    const endHalfW = END_DIST * Math.tan(THREE.MathUtils.degToRad(23)) * (size.width / size.height);
    // (0.25: between the card's edge and the label — at 0.42 the ember sat
    // directly under the "Awareness" word)
    const endX = (wide ? endHalfW * 0.25 : 0) - h.x * figScale;
    g.position.set(
      THREE.MathUtils.lerp(startX, endX, te),
      THREE.MathUtils.lerp(startY, -h.y * figScale, te),
      THREE.MathUtils.lerp(0, endZ, te) - (1 - k.current) * 2,
    );
    // the figure scales with the frame (world units, 1 = seated height)
    if (figure.current) figure.current.scale.setScalar(figScale);
    // drag turns it, it never turns on its own (owner: fixed but flexible)
    const snap = 3 + world.mindSpin.dragging.get() * 9;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, world.mindSpin.y.get(), snap, d);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, world.mindSpin.x.get() * (1 - te), snap, d);

    // the layers sit at the heart; each fades in with its phase, and the
    // inner ones brighten as the scan goes deeper
    if (layers.current) layers.current.position.copy(h).multiplyScalar(figScale);
    const cap = wide ? 1 : 0.55;
    const layerK = [
      1,
      smooth(s, 0.18, 0.3),
      smooth(s, 0.46, 0.58),
      smooth(s, 0.7, 0.82),
    ];
    for (let i = 0; i < RADII.length; i++) {
      const m = shellMats.current[i];
      if (m) m.uniforms.uOpacity.value = OPACITY[i] * layerK[i] * cap * vis;
    }

    // the ember at the heart: present from the start, the room's one bright
    const breath = 1 + Math.sin((state.clock.elapsedTime * Math.PI * 2) / 6) * 0.18;
    const emberK = vis * (0.45 + 0.55 * phase.aware(s));
    // it shrinks as you arrive — at the end distance a full-size ember filled
    // a fifth of the frame as a flat pale disc
    const near = 1 - 0.62 * te;
    if (ember.current) {
      ember.current.scale.setScalar(breath * near);
      (ember.current.material as THREE.MeshBasicMaterial).opacity = emberK;
    }
    if (halo.current) {
      halo.current.scale.setScalar(breath * 0.9 * near);
      (halo.current.material as THREE.SpriteMaterial).opacity = 0.5 * emberK;
    }
    if (ring.current) {
      ring.current.scale.setScalar((1.6 + (breath - 1) * 6) * near);
      ring.current.lookAt(state.camera.position);
      (ring.current.material as THREE.MeshBasicMaterial).opacity =
        Math.max(0, 0.4 - (breath - 1) * 1.2) * emberK * phase.aware(s);
    }
  });

  return (
    <group ref={group} visible={false}>
      {/* the figure suspends on its two GLBs; the layers keep rendering */}
      <group ref={figure}>
        {opened && (
          <Suspense fallback={null}>
            <Meditator k={k} scanRef={scan} heartRef={heart} />
          </Suspense>
        )}
      </group>
      <group ref={layers}>
        {RADII.map((r, i) => (
          <mesh key={r} scale={r} frustumCulled={false}>
            <sphereGeometry args={[1, 48, 48]} />
            <shaderMaterial
              ref={(m) => {
                shellMats.current[i] = m;
              }}
              vertexShader={SHELL_VERT}
              fragmentShader={SHELL_FRAG}
              uniforms={shellUniforms[i]}
              transparent
              depthWrite={false}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        ))}
        {/* small hot core + wide halo reads as light */}
        <mesh ref={ember}>
          <sphereGeometry args={[0.05, 24, 24]} />
          <meshBasicMaterial color={EMBER} toneMapped={false} transparent opacity={0} />
        </mesh>
        <sprite ref={halo} scale={0}>
          <spriteMaterial map={glow} color={GOLD} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
        <mesh ref={ring}>
          <ringGeometry args={[0.155, 0.165, 64]} />
          <meshBasicMaterial
            color={GOLD}
            toneMapped={false}
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}

// NO module-level preload: the chunk loads with the canvas on every desktop
// visit, and a preload here fetched the models for visitors who never open
// Mind (the v18 lazy rule — the brain had regressed this way). The figure
// mounts after progress.mind first moves (useMindOpened).
