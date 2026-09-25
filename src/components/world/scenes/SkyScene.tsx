"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useWorld } from "../WorldProvider";
import { CAMERA_Z, WARM, localMinutes, mulberry32 } from "../constants";
import {
  TZ,
  DAY_MIN,
  FALLBACK_RISE,
  FALLBACK_SET,
  isoMin,
  tickSunScrub,
  effMinutes,
  effNight,
  writeSunAnchor,
} from "../sunScrub";
import { useWeather } from "@/lib/useWeather";

/**
 * The living sky (2026-07-19): the front page's missing live signal — the
 * actual sun or moon riding today's real Dallas sunrise→sunset arc (times
 * from /api/weather), stars after dark, a bird or two crossing by day.
 * Everything follows the HeroClouds gate contract (breathe in slow, leave
 * fast, hero-only) and sits far behind the house. This is a scene layer with
 * a handful of hand-authored elements — not a particle field; dust stays
 * banished. The sun is a designated Bloom bright (×2.2), like the windows.
 */

/** Soft radial glow — canvas-made, the cloudTexture pattern. */
export function glowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.85)");
  g.addColorStop(0.55, "rgba(255,255,255,0.28)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

// how much of the celestial body each sky lets through
const DIM: Record<string, number> = {
  Clear: 1,
  Clouds: 0.55,
  Fog: 0.3,
  Drizzle: 0.15,
  Rain: 0.15,
  Snow: 0.15,
  Thunderstorm: 0,
};

const STARS_VERT = /* glsl */ `
  uniform float uTime;
  attribute float aSeed;
  varying float vTw;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = 1.4 + aSeed * 2.2;
    vTw = 0.55 + 0.45 * sin(uTime * (0.4 + aSeed * 1.3) + aSeed * 43.0);
  }
`;
const STARS_FRAG = /* glsl */ `
  uniform float uOp;
  uniform vec3 uColor;
  varying float vTw;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float disc = smoothstep(0.5, 0.12, length(c));
    gl_FragColor = vec4(uColor, disc * vTw * uOp);
  }
`;

const smooth = (v: number, a: number, b: number) => {
  const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const SUN_HIGH = new THREE.Color("#FFE9C4").multiplyScalar(2.2);
const SUN_LOW = new THREE.Color("#F0904E").multiplyScalar(1.9);
const MOON = new THREE.Color("#C9D4EE").multiplyScalar(1.35);

export function SkyScene() {
  const world = useWorld();
  const weather = useWeather();

  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const bodyMat = useRef<THREE.MeshBasicMaterial>(null);
  const halo = useRef<THREE.Mesh>(null);
  const haloMat = useRef<THREE.MeshBasicMaterial>(null);
  const starsMat = useRef<THREE.ShaderMaterial>(null);
  const birdRefs = useRef<(THREE.Group | null)[]>([]);
  const wingRefs = useRef<(THREE.Mesh | null)[]>([]);
  const op = useRef(0);
  const nightK = useRef(0);
  const minutes = useRef(-1);
  const minAcc = useRef(1); // force first-frame read

  const texture = useMemo(() => glowTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);

  const viewport = useThree((s) => s.viewport);
  // the sky plane sits at z −10 (stars −11): scale NDC placements out there
  const sky = useMemo(() => {
    const zk = (CAMERA_Z + 10) / CAMERA_Z;
    return {
      halfW: (viewport.width / 2) * zk,
      halfH: (viewport.height / 2) * zk,
    };
  }, [viewport.width, viewport.height]);

  const starCount = world.tier === "lite" ? 90 : 180;
  const stars = useMemo(() => {
    const rand = mulberry32(43);
    const positions = new Float32Array(starCount * 3);
    const seeds = new Float32Array(starCount);
    const zk = (CAMERA_Z + 11) / CAMERA_Z;
    const hw = (viewport.width / 2) * zk;
    const hh = (viewport.height / 2) * zk;
    for (let i = 0; i < starCount; i++) {
      positions[i * 3] = (rand() * 2 - 1) * hw * 1.05;
      positions[i * 3 + 1] = (0.02 + rand() * 1.02) * hh;
      positions[i * 3 + 2] = -11 - rand();
      seeds[i] = rand();
    }
    return { positions, seeds };
  }, [starCount, viewport.width, viewport.height]);

  const starUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOp: { value: 0 },
      uColor: { value: new THREE.Color("#DDE2EE") },
    }),
    [],
  );

  const wingGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([0, 0, 0, 1, 0.2, 0, 0.9, -0.06, 0], 3),
    );
    g.computeVertexNormals();
    return g;
  }, []);

  const scratchColor = useMemo(() => new THREE.Color(), []);
  const scratchV = useMemo(() => new THREE.Vector3(), []);
  const scratchV2 = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, d) => {
    const g = group.current;
    if (!g) return;
    // wall clock (re-read ~1/s) + the scrub blend tick — BOTH above the
    // visibility early-out, so a release eases home even while the sky is
    // off-stage (visitor scrubs, then immediately opens a room)
    minAcc.current += d;
    if (minAcc.current >= 1) {
      minAcc.current = 0;
      minutes.current = localMinutes(TZ);
    }
    const realMin = minutes.current;
    const rise = weather.sunrise ? isoMin(weather.sunrise) : FALLBACK_RISE;
    const set = weather.sunset ? isoMin(weather.sunset) : FALLBACK_SET;
    if (realMin >= 0) tickSunScrub(d, realMin, weather.isNight ? 1 : 0, rise, set);

    const heroP = world.progress.hero.get();
    const target = world.gatePhase === "open" && heroP > 0.05 ? 1 : 0;
    op.current = THREE.MathUtils.damp(op.current, target, target < op.current ? 3 : 0.8, d);
    const on = op.current > 0.01;
    g.visible = on;
    if (!on || realMin < 0) {
      writeSunAnchor({ x: 0, y: 0, vis: 0, size: 0 });
      return;
    }

    const t = state.clock.elapsedTime;
    // scene time: real, scrubbed, or easing between (readouts never read this)
    const now = effMinutes(realMin);
    const nightNow = effNight(weather.isNight ? 1 : 0);
    const isNightEff = nightNow > 0.5;
    const dim = DIM[weather.condition] ?? 0.6;
    nightK.current = THREE.MathUtils.damp(nightK.current, nightNow, 1.2, d);
    const nk = nightK.current;

    // ── the body: sun by day, moon by night, on the real arc ────────
    let frac: number;
    if (!isNightEff) {
      frac = set > rise ? (now - rise) / (set - rise) : 0.5;
    } else {
      const nightLen = DAY_MIN - set + rise;
      const sinceSet = now >= set ? now - set : now + DAY_MIN - set;
      frac = nightLen > 0 ? sinceSet / nightLen : 0.5;
    }
    if (!Number.isFinite(frac) || frac < 0 || frac > 1) frac = 0.5;
    const x = (-0.7 + 1.2 * frac) * sky.halfW;
    const y = (-0.15 + 0.9 * Math.sin(Math.PI * frac)) * sky.halfH;
    const horizon = 1 - Math.sin(Math.PI * frac); // 1 at the edges of the arc

    let discS = 0;
    if (body.current && halo.current && bodyMat.current && haloMat.current) {
      body.current.position.set(x, y, -10);
      halo.current.position.set(x, y, -10.01);
      discS = sky.halfH * (isNightEff ? 0.11 : 0.15);
      body.current.scale.setScalar(discS);
      halo.current.scale.setScalar(discS * (isNightEff ? 3.2 : 4.2));
      if (isNightEff) {
        bodyMat.current.color.copy(MOON);
        haloMat.current.color.set("#AEB9D6");
      } else {
        bodyMat.current.color.copy(scratchColor.copy(SUN_HIGH).lerp(SUN_LOW, smooth(horizon, 0.35, 1)));
        haloMat.current.color.set("#E8B47E");
      }
      const bodyOp = op.current * dim * (isNightEff ? 0.85 : 0.95);
      bodyMat.current.opacity = bodyOp;
      haloMat.current.opacity = bodyOp * 0.16;
    }

    // ── project the body for the DOM grab handle ────────────────────
    scratchV.set(x, y, -10).project(state.camera);
    scratchV2.set(x, y + discS * 0.5, -10).project(state.camera);
    writeSunAnchor({
      x: (scratchV.x + 1) * (state.size.width / 2),
      y: (1 - scratchV.y) * (state.size.height / 2),
      vis: op.current * (dim > 0.08 ? 1 : 0),
      size: Math.abs(scratchV.y - scratchV2.y) * state.size.height,
    });

    // ── stars come out with the dark (and hide behind real weather) ─
    if (starsMat.current) {
      starsMat.current.uniforms.uTime.value = t;
      starsMat.current.uniforms.uOp.value = op.current * nk * smooth(dim, 0.2, 0.55) * 0.85;
    }

    // ── a bird or two crossing, by day, in kind skies ───────────────
    const birdsOn =
      world.tier === "full" &&
      nk < 0.4 &&
      (weather.condition === "Clear" || weather.condition === "Clouds");
    for (let b = 0; b < 2; b++) {
      const bird = birdRefs.current[b];
      if (!bird) continue;
      const period = 37 + b * 16;
      const local = (t + b * 19) % period;
      const tc = local / 13; // 13s crossing
      const flying = birdsOn && tc <= 1;
      bird.visible = flying;
      if (!flying) continue;
      const dir = b % 2 === 0 ? 1 : -1;
      bird.position.set(
        dir * (-1.25 + 2.5 * tc) * sky.halfW,
        (0.42 + b * 0.19 + Math.sin(tc * 5 + b * 3) * 0.05) * sky.halfH,
        -9,
      );
      bird.scale.setScalar(sky.halfH * 0.05);
      const flap = Math.sin(t * 8 + b * 2.1) * 0.6;
      const left = wingRefs.current[b * 2];
      const right = wingRefs.current[b * 2 + 1];
      if (left) left.rotation.x = flap;
      if (right) right.rotation.x = -flap;
    }
  });

  return (
    <group ref={group} visible={false} userData={WARM}>
      {/* halo behind, disc in front — both soft quads (never gl_Points) */}
      <mesh ref={halo}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial ref={haloMat} map={texture} transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh ref={body}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial ref={bodyMat} map={texture} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      <points frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[stars.positions, 3]} />
          <bufferAttribute attach="attributes-aSeed" args={[stars.seeds, 1]} />
        </bufferGeometry>
        <shaderMaterial
          ref={starsMat}
          vertexShader={STARS_VERT}
          fragmentShader={STARS_FRAG}
          uniforms={starUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      {[0, 1].map((b) => (
        <group
          key={b}
          ref={(el) => {
            birdRefs.current[b] = el;
          }}
          visible={false}
        >
          {[0, 1].map((w) => (
            <mesh
              key={w}
              geometry={wingGeo}
              scale={[w === 0 ? -1 : 1, 1, 1]}
              ref={(el) => {
                wingRefs.current[b * 2 + w] = el;
              }}
            >
              <meshBasicMaterial color="#241A12" transparent opacity={0.85} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
