"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useWorld } from "./WorldProvider";
import { GATE_STAGE } from "./gateBridge";
import { CAMERA_Z, mulberry32 } from "./constants";
import { cloudTexture } from "./GateField";

/**
 * The Parting (v30) — the depth layer the shader veil can't be.
 *
 * GateField's interference medium is a flat quad: it can open an aperture but
 * it cannot rush past you. omswami.com's exit gets its "you travel THROUGH"
 * from two systems at once — screen-space clouds flying apart AND the scene
 * group pushing z:+200 -> 0 through a mist mesh. This is our mist mesh:
 * instanced billboard sprites ringed around the doorway at REAL depths
 * (z 0.4..10, camera at 11). At rest they drift like breath on cold air; on
 * Enter they part radially AND stream toward the camera, so near sprites loom
 * and sweep past while far ones dissolve — perspective does the 3D for free.
 *
 * Laws carried over from the gate files:
 * - depthTest:false + depthWrite:false, renderOrder 100 — same painter tier
 *   as GateField's veil, so mist sits under the door assembly (101-104) and
 *   over the field wherever the veil has opened.
 * - the palette stays the world's: cool indigo medium, a few hearth-warm
 *   wisps nearest the aperture (essay.ts:54 — the warm human gate).
 * - alpha stays faint: the field is the star; mist only sells depth.
 */

const VERT = /* glsl */ `
attribute vec3 aRing;   // x,y = ring offset as fraction of half-viewport; z = world depth
attribute float aSeed;
attribute float aSize;  // apparent size, pre-scaled for rest distance
attribute float aWarm;  // 1 = hearth-lit wisp near the aperture
uniform float uTime, uDive, uArrive;
uniform vec3 uCenter;   // measured aperture centre in world units
uniform vec2 uDim;      // half-viewport in world units (slight overscan)
varying vec2 vUv;
varying float vAlpha;
varying float vWarm;
varying float vSeed;

void main() {
  vUv = uv;
  vWarm = aWarm;
  vSeed = aSeed;
  float d = pow(clamp(uDive, 0.0, 1.0), 2.6); // pow of a negative is NaN, and one NaN pixel blacks the frame through Bloom
  // the parting rides the field's own collapse curve — stillness first,
  // then everything leaves at once
  float part = smoothstep(0.05, 0.85, d);

  // idle drift — a slow wobble and a deeper z-breath, agitated like the field
  float t = uTime * 0.10 + aSeed * 6.2831;
  vec2 wob = vec2(
    sin(t * 1.7 + aSeed * 9.0),
    cos(t * 1.3 + aSeed * 7.0)
  ) * (0.05 + aSeed * 0.035);
  float zbob = sin(t * 0.8 + aSeed * 11.0) * 0.3;

  // ring offset in world units; during arrive it condenses 14% inward with
  // the medium instead of being born in place
  vec2 off = (aRing.xy + wob) * uDim * mix(1.14, 1.0, uArrive);
  vec3 p = vec3(uCenter.xy + off, aRing.z + zbob);

  // parting: outward along the ring direction, and through the camera.
  // Everything travels +z far enough to cross the camera plane (z 11), so
  // near sprites sweep past early and far ones dissolve as they arrive.
  vec2 dir = normalize(off + vec2(0.0001, 0.0001));
  p.xy += dir * part * (4.0 + aSeed * 3.5);
  p.z  += part * (13.0 + aSeed * 7.0);

  // billboard: expand the quad in view space — the projection's w-divide
  // gives true perspective, so approaching sprites loom on their own
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  mv.xy += position.xy * aSize * (1.0 + part * 0.35);
  gl_Position = projectionMatrix * mv;

  vAlpha = uArrive * (1.0 - part) * (0.14 + aSeed * 0.09);
}
`;

const FRAG = /* glsl */ `
precision mediump float;
uniform sampler2D uTex;
varying vec2 vUv;
varying float vAlpha;
varying float vWarm;
varying float vSeed;

void main() {
  float a = texture2D(uTex, vUv).a;
  // the medium's own palette: trough indigo up to crest slate
  vec3 cool = mix(vec3(0.055, 0.075, 0.15), vec3(0.23, 0.29, 0.46), vSeed);
  // hearth-lit wisps carry the door's gold into the mist
  vec3 warm = vec3(0.55, 0.40, 0.21);
  vec3 c = mix(cool, warm, vWarm);
  gl_FragColor = vec4(c, a * vAlpha);
}
`;

export function GateMist() {
  const world = useWorld();
  const mat = useRef<THREE.ShaderMaterial>(null);
  const viewport = useThree((s) => s.viewport);
  const count = world.tier === "full" ? 44 : 16;

  const tex = useMemo(() => cloudTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);

  const geo = useMemo(() => {
    const rand = mulberry32(20260918);
    const ring = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    const size = new Float32Array(count);
    const warm = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      // elliptical ring around the doorway; rr>1 lets sprites live off-frame
      // at rest the way omswami's painted clouds bleed past the edges
      const rr = 0.55 + rand() * 0.72;
      ring[i * 3 + 0] = Math.cos(a) * rr * 1.05;
      ring[i * 3 + 1] = Math.sin(a) * rr * 0.92;
      // depth mix: most mid-field, a quarter near, a few at the camera's cheek
      const zr = rand();
      const z = zr < 0.6 ? 0.4 + zr * 6 : zr < 0.85 ? 4 + (zr - 0.6) * 20 : 9 + rand() * 1.4;
      ring[i * 3 + 2] = z;
      const s = rand();
      seed[i] = s;
      // apparent size held constant across depth: size in world units scaled
      // by rest distance (camera at CAMERA_Z), so perspective reads as real
      size[i] = (1.5 + s * 2.4) * ((CAMERA_Z - z) / CAMERA_Z);
      warm[i] = rr < 0.75 && rand() < 0.35 ? 1 : 0;
    }
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(base.getIndex());
    g.setAttribute("position", base.getAttribute("position"));
    g.setAttribute("uv", base.getAttribute("uv"));
    g.setAttribute("aRing", new THREE.InstancedBufferAttribute(ring, 3));
    g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 1));
    g.setAttribute("aSize", new THREE.InstancedBufferAttribute(size, 1));
    g.setAttribute("aWarm", new THREE.InstancedBufferAttribute(warm, 1));
    g.instanceCount = count;
    base.dispose();
    return g;
  }, [count]);
  useEffect(() => () => geo.dispose(), [geo]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDive: { value: 0 },
      uArrive: { value: 0 },
      uTex: { value: tex },
      uCenter: { value: new THREE.Vector3(0, 0, 0) },
      uDim: { value: new THREE.Vector2(6, 4) },
    }),
    [tex],
  );

  useFrame((state) => {
    const m = mat.current;
    if (!m) return;
    m.uniforms.uTime.value = state.clock.elapsedTime;
    m.uniforms.uDive.value = world.dive.get();
    m.uniforms.uArrive.value = world.arrive.get();
    // the ring follows the measured doorway, same contract as GateField
    (m.uniforms.uCenter.value as THREE.Vector3).set(
      (GATE_STAGE.x - 0.5) * viewport.width,
      (0.5 - GATE_STAGE.y) * viewport.height,
      0,
    );
    (m.uniforms.uDim.value as THREE.Vector2).set(
      viewport.width * 0.53,
      viewport.height * 0.53,
    );
  });

  if (world.gatePhase === "open") return null;

  return (
    <mesh geometry={geo} renderOrder={100} frustumCulled={false}>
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
