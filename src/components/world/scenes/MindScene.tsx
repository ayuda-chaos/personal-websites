"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useWorld } from "../WorldProvider";
import { COLOR_ACCENT } from "../constants";

// world · body · thoughts · awareness — outermost to innermost, matching MIND.rings
const RADII = [3.4, 2.55, 1.7, 0.85];
const OPACITY = [0.3, 0.42, 0.55, 0.7];
// ×2.5 into HDR so only the ember blooms at the high threshold
const EMBER = new THREE.Color(COLOR_ACCENT).multiplyScalar(2.5);

const smooth = (v: number, a: number, b: number) => {
  const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// shared edge-fade window — shells never glow behind neighboring sections
const sceneFade = (p: number) => smooth(p, 0.12, 0.28) * (1 - smooth(p, 0.78, 0.88));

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
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 2.2);
    gl_FragColor = vec4(uColor * (0.85 + fr), fr * uOpacity);
  }
`;

function Shell({ radius, opacity }: { radius: number; opacity: number }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const world = useWorld();
  const size = useThree((s) => s.size);
  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(COLOR_ACCENT) },
      uOpacity: { value: 0 },
    }),
    [],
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
    if (mat.current) mat.current.uniforms.uOpacity.value = opacity * cap * sceneFade(p) * quiet;
  });
  return (
    <mesh scale={radius} frustumCulled={false}>
      <sphereGeometry args={[1, 48, 48]} />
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

/**
 * Ten days, made spatial: four nested membranes — the world, the body,
 * thoughts, awareness. Scroll carries you inward; each shell sweeps past and
 * you end just inside the last one, with the innermost thing glowing ahead.
 */
export function MindScene() {
  const world = useWorld();
  const group = useRef<THREE.Group>(null);
  const ember = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Mesh>(null);
  const size = useThree((s) => s.size);

  useFrame((state, d) => {
    const g = group.current;
    if (!g) return;
    const p = world.progress.mind.get();
    const on = p > 0.1 && p < 0.9;
    g.visible = on;
    if (!on) return;

    const wide = size.width / size.height > 1.1;
    const travel = smooth(p, 0.28, 0.78);
    // the layers come to meet you; you end just inside "awareness"
    g.position.set((wide ? 2.3 : 0) * (1 - travel * 0.85), 0, travel * 10.3);
    g.rotation.y += d * 0.05;

    // the innermost thing breathes (6s, matching .animate-soft-breath);
    // it rests fully while the account is read — no pulsing behind the text
    const breath = 1 + Math.sin((state.clock.elapsedTime * Math.PI * 2) / 6) * 0.18;
    const fade = sceneFade(p) * (1 - world.stillness.get());
    if (ember.current) {
      ember.current.scale.setScalar(breath);
      (ember.current.material as THREE.MeshBasicMaterial).opacity = fade;
    }
    if (halo.current) {
      halo.current.scale.setScalar(breath * 2.6);
      (halo.current.material as THREE.MeshBasicMaterial).opacity = 0.16 * fade;
    }
    // the breath, made visible: a thin ring swelling on the same 6s rhythm
    if (ring.current) {
      ring.current.scale.setScalar(1.6 + (breath - 1) * 10);
      (ring.current.material as THREE.MeshBasicMaterial).opacity =
        (0.42 - (breath - 1) * 1.4) * fade;
    }
  });

  return (
    <group ref={group} visible={false}>
      {RADII.map((r, i) => (
        <Shell key={r} radius={r} opacity={OPACITY[i]} />
      ))}
      <mesh ref={ember}>
        <sphereGeometry args={[0.07, 24, 24]} />
        <meshBasicMaterial color={EMBER} toneMapped={false} transparent />
      </mesh>
      <mesh ref={halo}>
        <sphereGeometry args={[0.07, 24, 24]} />
        <meshBasicMaterial
          color={EMBER}
          toneMapped={false}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh ref={ring}>
        <ringGeometry args={[0.155, 0.165, 64]} />
        <meshBasicMaterial
          color={COLOR_ACCENT}
          toneMapped={false}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}
