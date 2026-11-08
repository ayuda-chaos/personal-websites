"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useWorld } from "./WorldProvider";
import { GATE_STAGE } from "./gateBridge";

/**
 * The Arrival (v14) — the entrance, re-registered to the field.
 *
 * This replaced the warm sepia raymarched cloud corridor. That gate promised
 * a cottage and the visitor landed in an intelligence world; the entrance and
 * the destination now speak the same shader language (see scenes/FieldScene).
 *
 * The choreography IS the owner's own physics, run forwards:
 *
 *   at rest  — the field at maximum agitation. Frequencies detuned wide,
 *              amplitude high, nothing resolved. "It is everywhere, all
 *              possibilities at once, free, flowing." (essay.ts:20)
 *   on enter — it COLLAPSES. The frequencies converge, the amplitude falls,
 *              the medium draws radially inward, and an aperture opens at the
 *              centre where the house condenses out of it. "The moment it is
 *              observed, it collapses from infinity to one fixed thing."
 *
 * The warm core at the centre is load-bearing, not decoration: essay.ts:54 —
 * "the infinite, uncatchable thing always has to come down through something
 * finite, a gate, and at that gate there is always a human standing." The
 * cool medium everywhere, one warm human aperture. Don't cool the core.
 *
 * Driven entirely by `world.dive` (0 -> 1 over the shared gate duration).
 * Timing is owned by constants.ts and Gate.tsx — not here.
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

uniform float uTime, uDive, uAspect, uLat, uArrive;
uniform vec2  uGateCenter;
varying vec2  vUv;

// This layer sits ON TOP of everything (renderOrder 100, depthTest off) and is
// the visitor's first impression, so it runs brighter than FieldScene's ground
// — but it still must never bloom. Bloom's threshold is 0.8 raw.
// NB the CameraRig dollies toward this quad during the dive, magnifying the
// cells; at 0.52 the crests went near-white and read as frosted glass rather
// than a medium (caught on the screencast). 0.38 keeps it a field.
const float CEIL = 0.38;

float wv(vec2 p, vec2 d, float f, float s, float ph) {
  return sin(dot(p, d) * f - uTime * s + ph);
}

void main() {
  vec2 p = (vUv - uGateCenter) * vec2(uAspect, 1.0);
  float r = length(p);

  // GateChoreo animates the dive MotionValue with ease [0.22,1,0.36,1] — an
  // fast ease that moves immediately while still preserving a visible collapse. Read raw, the
  // aperture was wide open before the collapse could be seen at all (captured
  // live). This power curve pushes the visual response back so the STILLING
  // reads first and the opening happens second. Never read uDive directly.
  // (NB: no backticks in this shader's comments — the whole FRAG is a JS
  // template literal and a stray backtick closes it. Cost one 500 here.)
  float d = pow(clamp(uDive, 0.0, 1.0), 2.6); // pow of a negative is NaN, and one NaN pixel blacks the frame through Bloom

  // the condensation — the medium wakes up soft and loudens into full
  // agitation as it fades in (arrive), instead of popping at full amplitude
  float arr = uArrive;

  // the collapse — one curve drives everything below
  float col_ = smoothstep(0.0, 0.75, d);

  // the medium draws radially inward toward the aperture
  vec2 dir = r > 0.0001 ? p / r : vec2(0.0);
  p -= dir * col_ * 0.42 * smoothstep(0.0, 1.3, r);

  // detuned and loud at rest; converged and quiet once observed
  float spread = mix(1.75, 0.55, col_);
  float amp    = mix(1.0, 0.42, col_);
  float drift  = mix(1.0, 0.12, col_);

  // this quad spans ~the whole frame, so p only reaches ~±0.5·aspect — at the
  // ground field's frequencies that is under one wave across and reads as
  // fog blobs, not interference. These are ~2x FieldScene's.
  float w1 = wv(p, normalize(vec2( 0.22, 1.00)), 15.0 * spread, 0.075 * drift, 0.0);
  float w2 = wv(p, normalize(vec2( 1.00, 0.34)), 21.5 * spread, 0.052 * drift, 1.7);
  float w3 = wv(p, normalize(vec2(-0.62, 0.78)), 10.5 * spread, 0.034 * drift, 4.1);
  float s = ((w1 + w2 + w3) / 3.0) * amp * (0.55 + 0.45 * arr);

  // As it collapses everything folds toward ONE held band. The band must stay
  // a real band: at 0.42 amplitude the frame flattened into a uniform wash for
  // ~400ms before the aperture opened, which read as fog, not as a collapse.
  // "One fixed thing" still has to be a THING.
  float held = sin(dot(p, normalize(vec2(0.22, 1.0))) * 4.1 - uTime * 0.02);
  s = mix(s, held * 0.95, col_);

  float b = smoothstep(-0.46, 0.66, s);

  // faint emergent lattice at the crests — hexagonal, never a rectilinear
  // grid (that reads as circuit/matrix and is banned in this world)
  float K = 26.0;
  float h = cos(dot(p, vec2( 1.0,  0.0)) * K + uTime * 0.05)
          + cos(dot(p, vec2(-0.5,  0.8660254)) * K - uTime * 0.038)
          + cos(dot(p, vec2(-0.5, -0.8660254)) * K + uTime * 0.028);
  float lat = smoothstep(0.6, 0.95, b) * smoothstep(0.55, 0.97, h / 3.0)
            * 0.05 * uLat * (1.0 - col_ * 0.7);

  // cool and genuinely blue — a desaturated grey ramp read as smoke
  vec3 trough = vec3(0.026, 0.035, 0.066);
  vec3 band   = vec3(0.068, 0.098, 0.196);
  vec3 crest  = vec3(0.185, 0.245, 0.410);
  vec3 c = mix(trough, band, b);
  c = mix(c, crest, smoothstep(0.58, 0.95, b) * 0.9);
  c += crest * lat;

  // the warm core — the finite gate with a human at it. It brightens as the
  // medium collapses into it, then hands off to the house.
  // tight, not broad: at exp(-r*r*2.1) with a 0.72 gain the warm core washed
  // the whole frame beige once the medium collapsed into it
  float core = exp(-r * r * 5.2);
  c += vec3(0.62, 0.40, 0.20) * core * (0.14 + col_ * 0.44);

  // a slow vignette so the frame edge never announces itself
  c *= 1.0 - 0.34 * smoothstep(0.35, 1.25, r);

  c = min(c, vec3(CEIL));

  // The aperture: a disc of transparency that opens from the centre outward.
  // Starts NEGATIVE so the veil is fully opaque at rest — the page behind the
  // gate must never show through before Enter.
  // opens earlier than the collapse completes, so the two overlap and there is
  // never a static frame — you watch it settle THROUGH the opening aperture
  float apert = mix(-0.65, 3.4, smoothstep(0.28, 0.95, d));
  float veil = smoothstep(apert - 0.55, apert + 0.5, r);
  float fade = 1.0 - smoothstep(0.88, 1.0, d);

  gl_FragColor = vec4(c, veil * fade * arr);
}
`;

/** Soft radial sprite — still the villa's shore skirt texture (HomeScene). */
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

export function GateField() {
  const world = useWorld();
  const mat = useRef<THREE.ShaderMaterial>(null);
  const viewport = useThree((s) => s.viewport);
  const size = useThree((s) => s.size);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDive: { value: 0 },
      uAspect: { value: 1 },
      uLat: { value: world.tier === "full" ? 1 : 0 },
      uArrive: { value: 0 },
      uGateCenter: { value: new THREE.Vector2(0.5, 0.5) },
    }),
    [world.tier],
  );

  useFrame((state) => {
    const m = mat.current;
    if (!m) return;
    m.uniforms.uTime.value = state.clock.elapsedTime;
    m.uniforms.uDive.value = world.dive.get();
    m.uniforms.uArrive.value = world.arrive.get();
    m.uniforms.uAspect.value = size.width / Math.max(size.height, 1);
    // the aperture follows the measured doorway, not the quad's centre
    // (the quad is 1.06× the viewport — undo that overscan)
    m.uniforms.uGateCenter.value.set(
      0.5 + (GATE_STAGE.x - 0.5) / 1.06,
      0.5 + (0.5 - GATE_STAGE.y) / 1.06,
    );
  });

  if (world.gatePhase === "open") return null;

  return (
    <mesh position={[0, 0, 0.05]} renderOrder={100} frustumCulled={false}>
      <planeGeometry args={[viewport.width * 1.06, viewport.height * 1.06]} />
      <shaderMaterial
        ref={mat}
        vertexShader={VERT}
        fragmentShader={FRAG}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        depthTest={false}
        toneMapped={false}
      />
    </mesh>
  );
}
