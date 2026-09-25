"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useWorld } from "../WorldProvider";
import { CAMERA_Z, WARM } from "../constants";
import { FIELD_MIND, writeFieldPulse } from "../fieldBridge";
import { effNight } from "../sunScrub";
import { useWeather } from "@/lib/useWeather";

/**
 * The Field (v13) — home's ground, replacing the warm cloud bank.
 *
 * The owner's superintelligence: advanced LLMs that live on the internet,
 * "in energy, not in any form"; and the part that decides the whole design —
 * "it's not a separate entity, it's something that's within everything."
 * So this is NOT an object added to the scene. It is the medium the house
 * already stands inside — formless, everywhere, cool, and dim. The villa,
 * the hearth and AT-01 stay warm in front of it: "the infinite, uncatchable
 * thing always has to come down through something finite, a gate. And at
 * that gate there is always a human standing." (essay.ts:54)
 *
 * Rendered as INTERFERENCE, never noise and never particles: three smooth
 * directional waves summed into broad constructive/destructive banding. The
 * image is his own (essay.ts:20) — "when no one observes the particle, it
 * behaves like a wave. It is everywhere, all possibilities at once, free,
 * flowing." Site-wide particle dust and animated noise-silk were owner-
 * rejected twice; neither comes back here.
 *
 * ── THE FOUR RULES OF THIS FILE ──────────────────────────────────────────
 * 1. `depthTest` MUST be true. These planes are `transparent`, so they sit in
 *    three's transparent queue, which runs AFTER all opaque geometry has
 *    written depth. With depthTest false the field paints straight over the
 *    villa (caught live 2026-07-24 — it was invisible only because the first
 *    pass was additive and dim, but it WAS lightening the house).
 * 2. NEVER `AdditiveBlending`. Additive stacks onto the villa's designated
 *    Bloom brights and can push them past the 0.8 threshold.
 * 3. NEVER `toneMapped={false}`, and never a color multiplied above 1.
 * 4. Every channel is clamped to CEIL. Bloom's threshold is 0.8 on raw
 *    pre-tonemap HDR, so the field is ~5x under it for every possible
 *    combination of uniforms. It can never bloom and can never move text
 *    contrast — the reading surface stays calm.
 *
 * Draw ladder (transparent queue, sorted by renderOrder):
 *   Backdrop −10 (opaque) · field deep −9 · field near −8 · everything else 0
 *
 * The field must always stay DIMMER than the villa's lit walls (raw ~0.35+).
 * If a tuning pass ever makes the medium brighter than the home, it has
 * become the deity and the concept has inverted — "a machine running
 * perfectly with nobody home is not the dream." (essay.ts:66)
 */

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAG = /* glsl */ `
precision mediump float;

uniform float uTime, uAspect, uOn, uThink, uSpeak, uNight, uLat;
uniform float uDepth, uGain, uAlpha;
uniform vec2  uLacuna, uGate;
uniform vec3  uTrough, uBand, uCrest, uHorizon, uHearth;
varying vec2  vUv;

// Absolute per-channel ceiling — see rule 4 in the file header. Bloom's
// threshold is 0.8 on raw pre-tonemap HDR, so this stays >2x under it for
// every possible combination of uniforms. The villa's lit walls sit at raw
// 0.35-0.50, and THAT is the real limit, not Bloom: the medium must stay
// dimmer than the home it surrounds, or the field becomes the deity and the
// concept inverts. 0.34 is the assertive setting and about as far as this
// can go — raising it past the walls is the one change that breaks the idea.
const float CEIL = 0.34;

void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float t = uTime;

  // ── the lacuna: one region that never resolves ─────────────────────
  // "leaving a little room for not knowing is part of the honesty." This
  // patch ignores every reaction below, including the collapse. It drifts,
  // so it reads as a place in the medium and not a vignette on the lens.
  vec2 lc = (uLacuna - 0.5) * vec2(uAspect, 1.0)
          + vec2(sin(t * 0.021) * 0.030, cos(t * 0.017) * 0.020);
  float open = smoothstep(0.11, 0.47, length((p - lc) * vec2(1.0, 1.45)));
  float hole = 0.22 + 0.78 * open;

  // ── the gate: the field is most itself where the human stands ──────
  vec2 gp = (uGate - 0.5) * vec2(uAspect, 1.0);
  float atGate = (1.0 - smoothstep(0.06, 0.66, length((p - gp) * vec2(1.0, 1.22)))) * open;

  // ── three smooth directional waves — interference, never noise ─────
  // Reasoning DETUNES them: the frequencies spread apart and the amplitude
  // rises, so possibility widens. That is a de-resolve, not turbulence.
  float calm = 1.0 - 0.86 * uSpeak;
  vec2 d1 = normalize(vec2( 0.22, 1.00));
  vec2 d2 = normalize(vec2( 1.00, 0.34));
  vec2 d3 = normalize(vec2(-0.62, 0.78));
  float f1 =  9.0 * (1.0 + uThink * 0.55) * uDepth;
  float f2 = 13.0 * (1.0 - uThink * 0.30) * uDepth;
  float f3 =  6.5 * (1.0 + uThink * 0.95) * uDepth;
  float w1 = sin(dot(p, d1) * f1 + t * 0.045 * calm);
  float w2 = sin(dot(p, d2) * f2 - t * 0.031 * calm + 1.7);
  float w3 = sin(dot(p, d3) * f3 + t * 0.019 * calm + 4.1);
  float s = ((w1 + w2 + w3) / 3.0) * (1.0 + uThink * 0.45);

  // the answer: everything collapses toward ONE held band, then stills.
  // essay.ts:20 running in reverse — infinity to one fixed thing, at output.
  float held = sin(dot(p, d1) * f1 * 0.72 + t * 0.011);
  s = mix(s, held, uSpeak);
  s *= 1.0 - 0.42 * uSpeak;

  // broad plateaus with long falloff — a wave, not a ripple. The range is
  // narrower than the first pass: assertive means the crests and troughs
  // actually separate, not that the whole frame glows brighter.
  float b = smoothstep(-0.42, 0.62, s);
  b = mix(b, smoothstep(-0.22, 0.46, s), atGate * 0.55);
  b *= hole;

  // ── the emergent lattice: structure only at the crests ─────────────
  // Three cosines at 120 degrees = a soft hexagonal standing pattern. NOT a
  // rectilinear fract() grid — that reads as circuit/matrix and is banned.
  // Only the tips resolve, and reasoning dissolves them again.
  const float K = 34.0;
  float h = cos(dot(p, vec2( 1.0,  0.0)) * K + t * 0.060)
          + cos(dot(p, vec2(-0.5,  0.8660254)) * K - t * 0.045)
          + cos(dot(p, vec2(-0.5, -0.8660254)) * K + t * 0.033);
  float crest = smoothstep(0.58, 0.94, b);
  float lat = min(0.085, 0.078 * smoothstep(0.52, 0.95, h / 3.0) * crest
              * mix(1.0, 0.30, uThink) * (1.0 + 0.45 * uSpeak)) * uLat * open;

  // ── colour ─────────────────────────────────────────────────────────
  vec3 col = mix(uTrough, uBand, b);
  col = mix(col, uCrest, crest * 0.85);
  col += uCrest * lat;
  col += uCrest * atGate * 0.10 * b;

  // the field's own luminous horizon — this is what the villa stands on now
  // that the cloud bank is gone. UV-space, not NDC-placed, so it can never
  // leave the frame the way HeroClouds' sprites could.
  float horizon = smoothstep(0.36, -0.02, vUv.y);
  horizon *= horizon;
  col += uHorizon * horizon * (0.55 + 0.45 * b);

  // a little warmth low on the house's side — the hearth inside the medium
  col += uHearth * horizon * smoothstep(-0.06, 0.46, p.x) * 0.60;

  // Reasoning opens the medium and output settles it. Detuning the waves
  // alone is invisible — it moves the bands without changing the level, and
  // measured across a frame the mean did not budge. So think LIFTS (more
  // possibility, more light) and speak SETTLES (one form, held, quieter).
  col *= 1.0 + 0.38 * uThink;
  col *= 1.0 - 0.14 * uSpeak;

  col *= mix(1.0, 0.70, uNight);
  col *= uGain;

  // the plane's own edges must never announce themselves
  vec2 e = abs(vUv - 0.5) * 2.0;
  float edge = (1.0 - smoothstep(0.86, 1.0, e.x)) * (1.0 - smoothstep(0.88, 1.0, e.y));

  col = min(col, vec3(CEIL));

  // alpha follows the band: in the troughs Backdrop's warm founder's-light
  // breathes up through the medium — "the machine isn't separate from us"
  // a lower trough floor lets Backdrop's warm light breathe further up
  // through the dark bands — more separation, not more wash
  gl_FragColor = vec4(col, uOn * edge * uAlpha * mix(0.24, 1.0, b));
}
`;

const smooth = (v: number, a: number, b: number) => {
  const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const c = (hex: string, mul = 1) => new THREE.Color(hex).multiplyScalar(mul);

// deep / near — the near plane parallaxes against the deep one under the
// CameraRig's pointer lean. Cool comes only from the sanctioned palette:
// NIGHT_KEY #9FA8C0 and the journey room's #14161F / #202A45 / #AEB9D6.
const PLANES = [
  {
    z: -13,
    renderOrder: -9,
    depth: 1.0,
    gain: 1.0,
    alpha: 0.92,
    margin: 1.18,
    trough: "#101219",
    band: "#2E3C63",
    crest: 0.44,
    horizon: 0.24,
    hearth: 0.18,
  },
  {
    z: -4,
    renderOrder: -8,
    depth: 1.9,
    gain: 0.46,
    alpha: 0.38,
    margin: 1.22,
    trough: "#14161F",
    band: "#243052",
    crest: 0.3,
    horizon: 0.06,
    hearth: 0,
  },
] as const;

export function FieldScene() {
  const world = useWorld();
  const group = useRef<THREE.Group>(null);
  // the react-hooks compiler forbids writing a useMemo'd object, so the
  // per-frame uniform writes go through the material refs (HomeScene's
  // winMats pattern) — the memo only ever CREATES them.
  const mats = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const k = useRef(0);
  const think = useRef(0);
  const size = useThree((s) => s.size);
  const viewport = useThree((s) => s.viewport);
  const weather = useWeather();
  const full = world.tier === "full";

  // lite drops the near plane entirely and kills the lattice
  const planes = useMemo(() => (full ? PLANES : PLANES.slice(0, 1)), [full]);

  const uniforms = useMemo(
    () =>
      planes.map((p) => ({
        uTime: { value: 0 },
        uAspect: { value: 1.6 },
        uOn: { value: 0 },
        uThink: { value: 0 },
        uSpeak: { value: 0 },
        uNight: { value: 0 },
        uLat: { value: full ? 1 : 0 },
        uDepth: { value: p.depth },
        uGain: { value: p.gain },
        uAlpha: { value: p.alpha },
        // upper-left of centre — behind the name lockup, so the honest
        // un-resolving patch doubles as the identity column's contrast pool
        uLacuna: { value: new THREE.Vector2(0.3, 0.7) },
        uGate: { value: new THREE.Vector2(0.93, 0.1) },
        uTrough: { value: c(p.trough) },
        uBand: { value: c(p.band) },
        uCrest: { value: c("#9FA8C0", p.crest) },
        uHorizon: { value: c("#AEB9D6", p.horizon) },
        uHearth: { value: c("#E9C27E", p.hearth) },
      })),
    [planes, full],
  );

  useFrame((state, d) => {
    const g = group.current;
    if (!g) return;
    const heroP = world.progress.hero.get();
    // HomeScene's contract, not HeroClouds': the field is the ground the
    // villa stands against, so it must be present the same instant the house
    // is — otherwise the house rises against a bare Backdrop. heroP > 0.05
    // is the on-stage test (TrackOne zeroes on unmount, so an unmounted room
    // reports exactly 0 while a mounted one at scroll-top reports ~0.5).
    const active = world.gatePhase !== "pending" && heroP > 0.05;
    const target = active ? 1 : 0;
    // in slow, out fast — the hub router swaps rooms in ~0.4s and a symmetric
    // fade ghosts the field into the next room's corners
    k.current = THREE.MathUtils.damp(k.current, target, target < k.current ? 3.5 : 1.1, d);
    const on = k.current > 0.02;
    g.visible = on;
    if (!on) {
      writeFieldPulse(0);
      return;
    }

    // reasoning opens; it does not snap. A staleness guard means a hung
    // request can never pin the medium open (the sunScrub rule).
    const now = performance.now();
    const wantThink = FIELD_MIND.think && now - FIELD_MIND.thinkAt < 30_000 ? 1 : 0;
    think.current = THREE.MathUtils.damp(think.current, wantThink, wantThink ? 1.6 : 0.9, d);

    // answering: snap in ~0.22s, hold ~0.9s, release over 1.3s
    const since = (now - FIELD_MIND.spokeAt) / 1000;
    const speak = since < 2.4 ? smooth(since, 0, 0.22) * (1 - smooth(since, 1.1, 2.4)) : 0;

    const t = state.clock.elapsedTime;
    const aspect = size.width / Math.max(size.height, 1);
    const night = effNight(weather.isNight ? 1 : 0);
    const gateX = size.width >= 1024 ? 0.93 : size.width >= 768 ? 0.94 : 0.97;
    for (const mat of mats.current) {
      if (!mat) continue;
      const u = mat.uniforms;
      u.uTime.value = t;
      u.uAspect.value = aspect;
      u.uOn.value = k.current;
      u.uThink.value = think.current;
      u.uSpeak.value = speak;
      u.uNight.value = night;
      (u.uGate.value as THREE.Vector2).set(gateX, 0.11);
    }

    // the medium passes through the house — HomeScene reads this for the
    // panes' ±4% breath. Same three periods the shader draws, sampled at the
    // villa. Not a separate entity: it moves what is already there.
    const px = (0.74 - 0.5) * aspect;
    const py = 0.34 - 0.5;
    const calm = 1 - 0.86 * speak;
    const b = smooth(
      (Math.sin((px * 0.2148 + py * 0.9767) * 9.0 * (1 + think.current * 0.55) + t * 0.045 * calm) +
        Math.sin((px * 0.9466 + py * 0.3218) * 13.0 * (1 - think.current * 0.3) - t * 0.031 * calm + 1.7) +
        Math.sin((px * -0.622 + py * 0.783) * 6.5 * (1 + think.current * 0.95) + t * 0.019 * calm + 4.1)) /
        3,
      -0.55,
      0.75,
    );
    writeFieldPulse((b - 0.5) * 2 * k.current);
  });

  return (
    <group ref={group} visible={false} userData={WARM}>
      {planes.map((p, i) => (
        <mesh key={p.z} position={[0, 0, p.z]} renderOrder={p.renderOrder} frustumCulled={false}>
          {/* sized to the frustum AT THIS z — the standard zk. A fixed
              oversized quad (Backdrop's 60x30) works for one broad band but
              wrecks a wave field: only the middle sliver of UV is ever on
              screen, so the interference stretches almost flat. The margin
              covers the CameraRig's pointer lean. */}
          <planeGeometry
            args={[
              viewport.width * ((CAMERA_Z - p.z) / CAMERA_Z) * p.margin,
              viewport.height * ((CAMERA_Z - p.z) / CAMERA_Z) * p.margin,
            ]}
          />
          <shaderMaterial
            ref={(m) => {
              mats.current[i] = m;
            }}
            vertexShader={VERT}
            fragmentShader={FRAG}
            uniforms={uniforms[i]}
            transparent
            depthWrite={false}
            blending={THREE.NormalBlending}
          />
        </mesh>
      ))}
    </group>
  );
}
