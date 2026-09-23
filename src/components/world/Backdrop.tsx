"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useWorld } from "./WorldProvider";
import { WORLD_SILK } from "./Atmosphere";

/**
 * The founder's light — the world's ground. A plain calm dark crossed by one
 * huge, ultra-soft oblique light, like late-evening window light in a study.
 * It never flutters: it slides slowly with scroll and takes each room's color
 * from the atmosphere engine (amber welcome, indigo flight, ember-dark mind).
 * Brightness is capped so text contrast never moves, and a damped dim keeps
 * the cloud gate's aperture deep while the gate is up.
 */

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uDeep;
  uniform vec3 uMid;
  uniform vec3 uGlow;
  uniform float uDim;
  uniform float uOffset;
  varying vec2 vUv;

  void main() {
    // one oblique band of light across the ground
    vec2 dir = normalize(vec2(0.82, 0.57));
    float d = dot(vUv - 0.5, dir) - uOffset;
    float beam = smoothstep(0.5, 0.0, abs(d));
    beam *= beam; // soft heart, long falloff

    float vertical = smoothstep(1.0, 0.0, vUv.y);
    vec3 light = mix(uMid, uGlow, vertical);
    vec3 col = uDeep + light * beam * 0.4;

    // soft edge vignette (far gentler than a post pass)
    vec2 c = vUv - 0.5;
    col *= 1.0 - 0.22 * smoothstep(0.25, 0.7, dot(c, c) * 2.0);

    gl_FragColor = vec4(col * uDim, 1.0);
  }
`;

export function Backdrop() {
  const world = useWorld();
  const mat = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uDeep: { value: new THREE.Color("#191714") },
      uMid: { value: new THREE.Color(WORLD_SILK.mid) },
      uGlow: { value: new THREE.Color(WORLD_SILK.glow) },
      uDim: { value: 0.5 },
      uOffset: { value: -0.12 },
    }),
    [],
  );

  useFrame((state, dt) => {
    const m = mat.current;
    if (!m) return;
    const bg = state.scene.background;
    if (bg && (bg as THREE.Color).isColor) {
      (m.uniforms.uDeep.value as THREE.Color).copy(bg as THREE.Color);
    }
    (m.uniforms.uMid.value as THREE.Color).copy(WORLD_SILK.mid);
    (m.uniforms.uGlow.value as THREE.Color).copy(WORLD_SILK.glow);
    // the light slides slowly down the page as you travel — no idle flutter
    const t = THREE.MathUtils.clamp(
      world.scrollY.get() / (state.size.height * 9),
      0,
      1,
    );
    m.uniforms.uOffset.value = THREE.MathUtils.damp(
      m.uniforms.uOffset.value,
      -0.12 + t * 0.24,
      1.5,
      dt,
    );
    // Keep the untouched gate deep, then lift the home exposure as soon as
    // the visitor enters so the opening reveals a world rather than a dark
    // interval. The field itself still owns the visual cover before Enter.
    const entering = world.gatePhase === "diving";
    m.uniforms.uDim.value = THREE.MathUtils.damp(
      m.uniforms.uDim.value,
      world.gatePhase === "pending" ? 0.5 : 1,
      entering ? 3.2 : 1.5,
      dt,
    );
  });

  return (
    <mesh position={[0, 0, -14]} renderOrder={-10} frustumCulled={false}>
      <planeGeometry args={[60, 30]} />
      <shaderMaterial
        ref={mat}
        vertexShader={VERT}
        fragmentShader={FRAG}
        uniforms={uniforms}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  );
}
