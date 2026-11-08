"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useWeather } from "@/lib/useWeather";
import { useWorld, SECTION_IDS, type SectionId } from "./WorldProvider";
import { COLOR_ACCENT, COLOR_INK, localMinutes, mulberry32 } from "./constants";
import { SUN_SCRUB, effMinutes, effNight } from "./sunScrub";

/**
 * Every section is its own room: scrolling blends the world's fog, background,
 * light and silk-backdrop colors between per-section atmospheres. Live Dallas
 * weather multiplies on top (fog density, night light, precipitation,
 * thunder). Backdrop reads WORLD_SILK each frame — the shared mutable.
 */
export const WORLD_SILK = {
  mid: new THREE.Color("#251C14"),
  glow: new THREE.Color("#3A2617"),
};

type Atmo = {
  fog: THREE.Color;
  bg: THREE.Color;
  density: number;
  key: THREE.Color;
  keyI: number;
  amb: number;
  tint: THREE.Color;
  silkMid: THREE.Color;
  silkGlow: THREE.Color;
};

const atmo = (
  fog: string,
  bg: string,
  density: number,
  key: string,
  keyI: number,
  amb: number,
  tint: string,
  silkMid: string,
  silkGlow: string,
): Atmo => ({
  fog: new THREE.Color(fog),
  bg: new THREE.Color(bg),
  density,
  key: new THREE.Color(key),
  keyI,
  amb,
  tint: new THREE.Color(tint),
  silkMid: new THREE.Color(silkMid),
  silkGlow: new THREE.Color(silkGlow),
});

// Warm-dark family throughout; journey goes desaturated indigo night,
// mind goes near-black. Hero tint MUST stay ink — it colors the gate's words.
// silkMid/silkGlow are the breathing backdrop's candlelit lift per room.
//
// v13 — hero's GROUND is cool (the field is formless, everywhere, not warm),
// but its key/amb stay warm: the villa, the hearth and AT-01 must keep reading
// as the finite warm gate standing inside it. Cool the key here and the whole
// concept dies — the house goes cold with the medium.
const ROOMS: Record<SectionId, Atmo> = {
  hero: atmo("#171A22", "#131519", 0.03, "#E8C9A8", 1.15, 0.38, COLOR_INK, "#1C2231", "#31405E"),
  about: atmo("#1C1815", "#181613", 0.028, "#E8C9A8", 1.0, 0.36, COLOR_INK, "#241B14", "#342316"),
  journey: atmo("#14161F", "#101218", 0.026, "#AEB9D6", 0.7, 0.3, "#C9D4EE", "#171B29", "#202A45"),
  machine: atmo("#171A1B", "#131617", 0.03, "#C7D3D6", 1.0, 0.4, "#D9E4E6", "#1B2124", "#232B30"),
  mind: atmo("#0E0C0A", "#0C0B09", 0.05, "#C77857", 0.35, 0.18, COLOR_ACCENT, "#120E0B", "#1D130C"),
  writing: atmo("#201812", "#1A1510", 0.03, "#E8C9A8", 1.2, 0.42, "#EFD9B8", "#291F12", "#3C2B15"),
  thoughts: atmo("#131015", "#100E12", 0.034, "#B98A6B", 0.7, 0.26, "#E09B72", "#1B1420", "#2B1C28"),
  work: atmo("#1B1814", "#171512", 0.028, "#E3C5A2", 1.05, 0.4, COLOR_INK, "#221A13", "#302214"),
  links: atmo("#191714", "#151310", 0.026, "#E8C9A8", 0.85, 0.34, COLOR_INK, "#201811", "#2B1F13"),
};

// weather multiplies the blended base fog (relative to Clear)
const FOG_MULT: Record<string, number> = {
  Clear: 1,
  Clouds: 1.22,
  Fog: 1.9,
  Drizzle: 1.3,
  Rain: 1.38,
  Snow: 1.33,
  Thunderstorm: 1.55,
};

const ss = (a: number, b: number, v: number) => {
  const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Plateau weight over a section's progress; hero owns the page top, links the end. */
function weight(id: SectionId, p: number) {
  if (id === "hero") return 1 - ss(0.65, 0.95, p);
  if (id === "links") return ss(0.05, 0.3, p);
  // v34: Journey is a long natural-height reading room now — its mood is a
  // presence plateau (progress is exactly 0 once the room unmounts), never a
  // scroll window that would drain the night flight mid-story
  if (id === "journey") return ss(0.02, 0.12, p);
  return ss(0.05, 0.35, p) * (1 - ss(0.65, 0.95, p));
}

const NIGHT_KEY = new THREE.Color("#9FA8C0");
// golden hour: the key light warms toward ember within ±45min of sunrise/sunset
const DUSK_KEY = new THREE.Color("#E8975C");
const isoMin = (iso: string) => Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));

const PRECIP_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uSway;
  uniform float uPoint;
  attribute float aSeed;
  varying float vA;
  void main() {
    vec3 p = position;
    p.y = mod(p.y - uTime * uSpeed * (0.7 + aSeed * 0.6) + aSeed * 20.0, 20.0) - 10.0;
    p.x += sin(uTime * (0.5 + aSeed) + aSeed * 6.2831) * uSway;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uPoint * (10.0 / max(-mv.z, 0.1));
    vA = smoothstep(30.0, 8.0, -mv.z);
  }
`;

const PRECIP_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uDash; // 1 = rain streak, 0 = snow disc
  varying float vA;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float streak = smoothstep(0.16, 0.05, abs(c.x)) * smoothstep(0.5, 0.3, abs(c.y));
    float disc = smoothstep(0.5, 0.2, length(c));
    float shape = mix(disc, streak, uDash);
    gl_FragColor = vec4(uColor, shape * uOpacity * vA);
  }
`;

function Precipitation({ kind }: { kind: "rain" | "snow" }) {
  const world = useWorld();
  const mat = useRef<THREE.ShaderMaterial>(null);
  const rain = kind === "rain";
  // integer, always — 500/3 is a fractional typed-array length (snow+lite
  // NaN'd the bounding sphere; caught 2026-07-16 via the ?wx preview)
  const count = Math.ceil((rain ? 900 : 500) / (world.tier === "lite" ? 3 : 1));

  const { positions, seeds } = useMemo(() => {
    const rand = mulberry32(rain ? 7 : 13);
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() * 2 - 1) * 16;
      positions[i * 3 + 1] = (rand() * 2 - 1) * 10;
      positions[i * 3 + 2] = -4 + (rand() * 2 - 1) * 5;
      seeds[i] = rand();
    }
    return { positions, seeds };
  }, [count, rain]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: rain ? 9 : 1.6 },
      uSway: { value: rain ? 0.05 : 0.5 },
      uPoint: { value: rain ? 26 : 16 },
      uDash: { value: rain ? 1 : 0 },
      uColor: { value: new THREE.Color(COLOR_INK) },
      uOpacity: { value: rain ? 0.16 : 0.32 },
    }),
    [rain],
  );

  useFrame((_, dt) => {
    if (mat.current) mat.current.uniforms.uTime.value += Math.min(dt, 0.05);
  });

  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aSeed" args={[seeds, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={mat}
        vertexShader={PRECIP_VERT}
        fragmentShader={PRECIP_FRAG}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

export function Atmosphere() {
  const { condition, isNight, sunrise, sunset } = useWeather();
  const world = useWorld();
  const fog = useRef<THREE.FogExp2>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const amb = useRef<THREE.AmbientLight>(null);
  const flash = useRef(0);
  const ambBase = useRef(ROOMS.hero.amb);
  const duskK = useRef(0);
  const duskAcc = useRef(1);

  // scratch + persistent blend state (zero per-frame allocations; ref so the
  // frame loop may mutate it)
  const S = useRef({
    bg: new THREE.Color(ROOMS.hero.bg),
    tFog: new THREE.Color(ROOMS.hero.fog),
    tBg: new THREE.Color(ROOMS.hero.bg),
    tKey: new THREE.Color(ROOMS.hero.key),
    tTint: new THREE.Color(ROOMS.hero.tint),
    tSilkMid: new THREE.Color(ROOMS.hero.silkMid),
    tSilkGlow: new THREE.Color(ROOMS.hero.silkGlow),
    tDensity: ROOMS.hero.density,
    tKeyI: ROOMS.hero.keyI,
    tAmb: ROOMS.hero.amb,
    nightKey: new THREE.Color(),
  }).current;

  useFrame((state, dt) => {
    // the world owns the canvas clear color (unmounting the canvas discards the scene)
    if (state.scene.background !== S.bg) state.scene.background = S.bg;
    // 1) blend room targets by section weights (targets may jump; outputs are damped)
    let sumW = 0;
    let fogR = 0, fogG = 0, fogB = 0, bgR = 0, bgG = 0, bgB = 0;
    let keyR = 0, keyG = 0, keyB = 0, tintR = 0, tintG = 0, tintB = 0;
    let smR = 0, smG = 0, smB = 0, sgR = 0, sgG = 0, sgB = 0;
    let density = 0, keyI = 0, ambI = 0;
    for (const id of SECTION_IDS) {
      const w = weight(id, world.progress[id].get());
      if (w <= 0) continue;
      const a = ROOMS[id];
      sumW += w;
      fogR += a.fog.r * w; fogG += a.fog.g * w; fogB += a.fog.b * w;
      bgR += a.bg.r * w; bgG += a.bg.g * w; bgB += a.bg.b * w;
      keyR += a.key.r * w; keyG += a.key.g * w; keyB += a.key.b * w;
      tintR += a.tint.r * w; tintG += a.tint.g * w; tintB += a.tint.b * w;
      smR += a.silkMid.r * w; smG += a.silkMid.g * w; smB += a.silkMid.b * w;
      sgR += a.silkGlow.r * w; sgG += a.silkGlow.g * w; sgB += a.silkGlow.b * w;
      density += a.density * w; keyI += a.keyI * w; ambI += a.amb * w;
    }
    if (sumW > 1e-4) {
      const inv = 1 / sumW;
      S.tFog.setRGB(fogR * inv, fogG * inv, fogB * inv);
      S.tBg.setRGB(bgR * inv, bgG * inv, bgB * inv);
      S.tKey.setRGB(keyR * inv, keyG * inv, keyB * inv);
      S.tTint.setRGB(tintR * inv, tintG * inv, tintB * inv);
      S.tSilkMid.setRGB(smR * inv, smG * inv, smB * inv);
      S.tSilkGlow.setRGB(sgR * inv, sgG * inv, sgB * inv);
      S.tDensity = density * inv;
      S.tKeyI = keyI * inv;
      S.tAmb = ambI * inv;
    } // else: keep previous targets (tracker mounts a frame late)

    // 2) damp the actual scene values toward the blended targets
    const f = 1 - Math.exp(-2 * dt);
    if (fog.current) {
      fog.current.color.lerp(S.tFog, f);
      fog.current.density = THREE.MathUtils.damp(
        fog.current.density,
        S.tDensity * (FOG_MULT[condition] ?? 1),
        2,
        dt,
      );
    }
    S.bg.lerp(S.tBg, f);
    WORLD_SILK.mid.lerp(S.tSilkMid, f);
    WORLD_SILK.glow.lerp(S.tSilkGlow, f);

    // scene night (0..1): real weather night, or the sun-scrub's blend
    const n = effNight(isNight ? 1 : 0);
    if (key.current) {
      // golden hour — proximity to sunrise/sunset in SCENE time (re-read ~1/s;
      // every frame while the sun is being scrubbed, so dragging across dusk
      // flares live)
      duskAcc.current += dt;
      if (duskAcc.current >= 1 || SUN_SCRUB.blend > 0.01) {
        duskAcc.current = 0;
        if (sunrise && sunset) {
          const now = effMinutes(localMinutes("America/Chicago"));
          const dist = Math.min(Math.abs(now - isoMin(sunrise)), Math.abs(now - isoMin(sunset)));
          duskK.current = 1 - ss(20, 45, dist);
        } else {
          duskK.current = 0;
        }
      }
      const night = 0.35 * n;
      S.nightKey.copy(S.tKey).lerp(NIGHT_KEY, night).lerp(DUSK_KEY, duskK.current * 0.55);
      key.current.color.lerp(S.nightKey, f);
      key.current.intensity = THREE.MathUtils.damp(
        key.current.intensity,
        S.tKeyI * (1 - 0.25 * n) * (1 + 0.12 * duskK.current),
        2,
        dt,
      );
    }
    if (amb.current) {
      if (condition === "Thunderstorm" && Math.random() < dt * 0.15) flash.current = 1;
      flash.current = Math.max(0, flash.current - dt * 2.5);
      ambBase.current = THREE.MathUtils.damp(
        ambBase.current,
        S.tAmb * (1 - 0.2 * n),
        2,
        dt,
      );
      amb.current.intensity = ambBase.current + flash.current * 1.4;
    }
  });

  const precip =
    condition === "Rain" || condition === "Drizzle" || condition === "Thunderstorm"
      ? "rain"
      : condition === "Snow"
        ? "snow"
        : null;

  return (
    <>
      <fogExp2 ref={fog} attach="fog" args={["#1E1915", 0.03]} />
      <ambientLight ref={amb} intensity={0.38} color={COLOR_INK} />
      <directionalLight ref={key} position={[6, 8, 4]} intensity={1.15} color="#E8C9A8" />
      <pointLight position={[-8, -4, -6]} intensity={0.5} color={COLOR_ACCENT} />
      {precip && <Precipitation kind={precip} />}
    </>
  );
}
