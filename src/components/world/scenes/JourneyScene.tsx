"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { useWorld } from "../WorldProvider";
import { useCompressedTexture } from "../assetPipeline";

const R = 1;
const GLOBE_PLANE = new THREE.Vector3(0, 0, 4);
// lat/long (deg) → point on a sphere of radius r.
function latLng(lat: number, lng: number, r = R) {
  const phi = (90 - lat) * THREE.MathUtils.DEG2RAD;
  const theta = (lng + 180) * THREE.MathUtils.DEG2RAD;
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  );
}
const KATHMANDU = latLng(27.7, 85.3);
const DALLAS = latLng(32.8, -96.8);
// ×2.5 into HDR so the high bloom threshold catches ONLY these brights
const ARC = new THREE.Color("#D97757").multiplyScalar(2.2);
const BRIGHT = new THREE.Color("#F0A987").multiplyScalar(2.5);
// deferred world — .ktx2 while the session supports it, sources otherwise
const EARTH_TEXTURES = {
  day: "/textures/earth_day.jpg",
  clouds: "/textures/earth_clouds.jpg",
  lights: "/textures/earth_lights.png",
} as const;

const smooth = (v: number, a: number, b: number) => {
  const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Subsolar point — where on Earth the sun is overhead at this instant.
// Approximate (±1°) declination + hour angle; plenty for a terminator.
const sunDirection = (() => {
  const out = new THREE.Vector3();
  return () => {
    const now = new Date();
    const day = (now.getTime() - Date.UTC(now.getUTCFullYear(), 0, 0)) / 864e5;
    const decl = 23.44 * Math.sin((2 * Math.PI * (day + 284)) / 365);
    const hours = now.getUTCHours() + now.getUTCMinutes() / 60;
    return out.copy(latLng(decl, 180 - hours * 15, 1)).normalize();
  };
})();
// The fixed aerial tilt of the globe assembly (see the inner <group> below).
// latLng() and the shader normals both live in the globe's object space, so
// the sun uniform needs NO transform — but the cloud key light sits one level
// up and needs the tilt applied to agree with the terminator.
const INNER_TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.1, 1.67, 0));

// Day/night globe: real texture on the lit side, NASA city lights on the dark
// side, blended across the live terminator. Normals + sun stay in object space
// so the terminator remains geographically pinned while the globe spins.
const GLOBE_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  void main() {
    vUv = uv;
    vNormal = normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const GLOBE_FRAG = /* glsl */ `
  uniform sampler2D dayMap;
  uniform sampler2D nightMap;
  uniform vec3 uSunDir;
  uniform float uFade;
  varying vec2 vUv;
  varying vec3 vNormal;
  void main() {
    float ndl = dot(normalize(vNormal), uSunDir);
    float dayF = smoothstep(-0.15, 0.3, ndl);
    vec3 day = texture2D(dayMap, vUv).rgb;
    vec3 night = texture2D(nightMap, vUv).rgb;
    // 0.08 ambient floor: the dark side stays faintly visible, never a black hole
    vec3 col = day * (0.08 + 0.95 * dayF) + night * 1.7 * pow(1.0 - dayF, 1.4);
    gl_FragColor = vec4(col * uFade, 1.0);
  }
`;

// Fresnel halo on a BackSide shell — the thin blue breath of atmosphere.
const ATMO_VERT = /* glsl */ `
  varying float vRim;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    vRim = pow(abs(dot(n, normalize(-mv.xyz))), 2.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const ATMO_FRAG = /* glsl */ `
  uniform float uFade;
  varying float vRim;
  void main() {
    gl_FragColor = vec4(vec3(0.30, 0.42, 0.75) * vRim * 3.2 * uFade, 1.0);
  }
`;

/**
 * The journey as a place: the Earth rises out of the fog as the section
 * arrives, the flight crosses Kathmandu → Dallas scrubbed by your scroll,
 * and the planet passes overhead as you move on.
 */
export function JourneyScene() {
  const world = useWorld();
  const group = useRef<THREE.Group>(null);
  const globe = useRef<THREE.Mesh>(null);
  const cloud = useRef<THREE.Mesh>(null);
  const ship = useRef<THREE.Mesh>(null);
  const dotA = useRef<THREE.Mesh>(null);
  const dotB = useRef<THREE.Mesh>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const globeMat = useRef<THREE.ShaderMaterial>(null);
  const atmoMat = useRef<THREE.ShaderMaterial>(null);
  const lineMat = useRef<THREE.LineBasicMaterial>(null);
  const cloudMat = useRef<THREE.MeshStandardMaterial>(null);
  const arcMat = useRef<THREE.MeshBasicMaterial>(null);
  const size = useThree((s) => s.size);
  const leanK = useRef(1);
  const { day, clouds, lights } = useCompressedTexture(EARTH_TEXTURES, (t) => {
    t.day.colorSpace = THREE.SRGBColorSpace; // day + lights feed the custom
    t.lights.colorSpace = THREE.SRGBColorSpace; // shader; clouds stay as-is
  });
  const occluders = [globe] as unknown as RefObject<THREE.Object3D>[];

  const globeUniforms = useMemo(
    () => ({
      dayMap: { value: day },
      nightMap: { value: lights },
      uSunDir: { value: new THREE.Vector3(1, 0, 0) },
      uFade: { value: 0 },
    }),
    [day, lights],
  );
  const atmoUniforms = useMemo(() => ({ uFade: { value: 0 } }), []);

  // Country borders + coastlines (Natural Earth 110m) — fetched lazily,
  // projected onto the sphere as one batch of line segments. No lines on
  // fetch failure; the globe stays complete without them.
  const [linesGeo, setLinesGeo] = useState<THREE.BufferGeometry | null>(null);
  useEffect(() => {
    let dead = false;
    Promise.all(
      ["/geo/coastline.geojson", "/geo/borders.geojson"].map((u) =>
        fetch(u).then((r) => r.json()),
      ),
    )
      .then((cols: { features: { geometry: { type: string; coordinates: unknown } }[] }[]) => {
        if (dead) return;
        const pts: number[] = [];
        const push = (line: number[][]) => {
          for (let i = 1; i < line.length; i++) {
            const a = latLng(line[i - 1][1], line[i - 1][0], 1.002);
            const b = latLng(line[i][1], line[i][0], 1.002);
            pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
          }
        };
        for (const col of cols)
          for (const f of col.features) {
            if (f.geometry.type === "LineString") push(f.geometry.coordinates as number[][]);
            else if (f.geometry.type === "MultiLineString")
              (f.geometry.coordinates as number[][][]).forEach(push);
          }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
        setLinesGeo(geo);
      })
      .catch(() => {});
    return () => {
      dead = true;
    };
  }, []);

  // drei's Html renders real DOM that ignores three's visibility — mount the
  // labels only while the scene is on stage.
  const [active, setActive] = useState(false);
  useEffect(
    () =>
      world.progress.journey.on("change", (v) => setActive(v > 0.1 && v < 0.76)),
    [world],
  );

  // Great-circle arc, Kathmandu → Dallas, lifted radially so it bulges over the
  // pole and stays *above* the surface the whole way. (The cities are nearly
  // antipodal, so a straight Bézier sags inside the globe and vanishes.)
  const curve = useMemo(() => {
    const from = KATHMANDU.clone().normalize();
    const to = DALLAS.clone().normalize();
    const pts: THREE.Vector3[] = [];
    const N = 64;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const dir = from.clone().lerp(to, t).normalize();
      const lift = 1 + 0.36 * Math.sin(Math.PI * t);
      pts.push(dir.multiplyScalar(lift));
    }
    return new THREE.CatmullRomCurve3(pts);
  }, []);
  const arcGeo = useMemo(() => new THREE.TubeGeometry(curve, 96, 0.009, 8, false), [curve]);

  useFrame((state, d) => {
    const g = group.current;
    if (!g) return;
    const p = world.progress.journey.get();
    // hard window + edge fades so the Earth never lingers behind neighbors
    const on = p > 0.08 && p < 0.88;
    g.visible = on;
    if (!on) return;
    const fade = smooth(p, 0.08, 0.16) * (1 - smooth(p, 0.76, 0.88));

    const enter = smooth(p, 0.08, 0.3);
    const exit = smooth(p, 0.72, 0.88);
    const wide = size.width / size.height > 1.1;
    const phone = size.width < 768;
    const frame = state.viewport.getCurrentViewport(state.camera, GLOBE_PLANE);
    const phoneScale = Math.min(frame.width * 0.33, frame.height * 0.19);

    // rises early, holds whole beside the story, sinks away at the end
    g.position.set(
      phone ? 0 : wide ? 2.4 : 0,
      phone
        ? frame.height * 0.04 - (1 - enter) * frame.height * 0.9 - exit * frame.height * 0.75
        : (wide ? -6 + enter * 5.9 : -4.7 + enter * 5.6) - exit * 4.5,
      4,
    );
    g.scale.setScalar(
      phone ? phoneScale * (0.85 + enter * 0.15) : wide ? 1.2 + enter * 0.6 : 0.78 + enter * 0.32,
    );
    // the slow turn of the crossing + it leans to meet your attention,
    // plus whatever spin your hands have given it (drag on the Journey stage)
    const dragging = world.earthSpin.dragging.get();
    // the lean yields while you hold the earth, returns on release
    leanK.current = THREE.MathUtils.damp(leanK.current, 1 - dragging, 4, d);
    const snap = 3 + dragging * 9; // tighter follow under the finger
    g.rotation.y = THREE.MathUtils.damp(
      g.rotation.y,
      p * 0.3 + world.pointer.x.get() * 0.45 * leanK.current + world.earthSpin.y.get(),
      snap,
      d,
    );
    g.rotation.x = THREE.MathUtils.damp(
      g.rotation.x,
      -world.pointer.y.get() * 0.18 * leanK.current + world.earthSpin.x.get(),
      snap,
      d,
    );

    if (cloud.current) cloud.current.rotation.y += d * 0.02;

    // the real sun, live. Sun and normals share the globe's object space, so
    // the terminator is geographically pinned for free — spinning the globe
    // carries the night side with the geography.
    const sun = sunDirection();
    if (key.current)
      key.current.position.copy(sun).applyQuaternion(INNER_TILT).multiplyScalar(5);
    if (globeMat.current) {
      (globeMat.current.uniforms.uSunDir.value as THREE.Vector3).copy(sun);
      // fog-swallow at the edges, via the shader so night lights fade too
      globeMat.current.uniforms.uFade.value = fade;
    }
    if (atmoMat.current) atmoMat.current.uniforms.uFade.value = fade;
    if (lineMat.current) lineMat.current.opacity = 0.32 * fade;
    if (cloudMat.current) cloudMat.current.opacity = 0.55 * fade;
    if (arcMat.current) arcMat.current.opacity = 0.8 * fade;
    const dotFade = (m: THREE.Mesh | null) => {
      if (m) (m.material as THREE.MeshBasicMaterial).opacity = fade;
    };
    dotFade(dotA.current);
    dotFade(dotB.current);
    dotFade(ship.current);

    // the flight, scrubbed by scroll — it rests at Dallas near the end
    const f = smooth(p, 0.3, 0.62);
    if (ship.current) {
      ship.current.position.copy(curve.getPoint(f));
      ship.current.scale.setScalar(f >= 1 ? 0.7 : 1);
    }

    const pulse = 1 + Math.sin(state.clock.elapsedTime * 2.4) * 0.25;
    dotA.current?.scale.setScalar(pulse);
    dotB.current?.scale.setScalar(pulse);

    // the earth carries its own sunrise — brighter, founder-grade clarity
    if (key.current) key.current.intensity = 3.0 * enter * (1 - exit);
  });

  return (
    <group ref={group} visible={false}>
      <directionalLight ref={key} position={[4, 1.5, 3]} intensity={0} color="#ffeccf" />
      {/* fixed aerial view: North Pole tipped toward the camera so the whole
          route arcs over the top — never behind the globe. */}
      <group rotation={[1.1, 1.67, 0]}>
        <mesh ref={globe}>
          <sphereGeometry args={[R, 64, 64]} />
          <shaderMaterial
            ref={globeMat}
            uniforms={globeUniforms}
            vertexShader={GLOBE_VERT}
            fragmentShader={GLOBE_FRAG}
          />
        </mesh>
        {linesGeo && (
          <lineSegments geometry={linesGeo}>
            <lineBasicMaterial ref={lineMat} color="#E8D5BE" transparent opacity={0} depthWrite={false} />
          </lineSegments>
        )}
        <mesh scale={1.07}>
          <sphereGeometry args={[R, 48, 48]} />
          <shaderMaterial
            ref={atmoMat}
            uniforms={atmoUniforms}
            vertexShader={ATMO_VERT}
            fragmentShader={ATMO_FRAG}
            side={THREE.BackSide}
            blending={THREE.AdditiveBlending}
            transparent
            depthWrite={false}
          />
        </mesh>
        <mesh ref={cloud} scale={1.012}>
          <sphereGeometry args={[R, 64, 64]} />
          <meshStandardMaterial ref={cloudMat} map={clouds} alphaMap={clouds} transparent opacity={0.55} depthWrite={false} />
        </mesh>

        <mesh geometry={arcGeo}>
          <meshBasicMaterial ref={arcMat} color={ARC} transparent opacity={0.8} toneMapped={false} />
        </mesh>

        <mesh ref={dotA} position={KATHMANDU.clone().multiplyScalar(1.02)}>
          <sphereGeometry args={[0.018, 16, 16]} />
          <meshBasicMaterial color={BRIGHT} toneMapped={false} transparent />
        </mesh>
        <mesh ref={dotB} position={DALLAS.clone().multiplyScalar(1.02)}>
          <sphereGeometry args={[0.018, 16, 16]} />
          <meshBasicMaterial color={BRIGHT} toneMapped={false} transparent />
        </mesh>

        {active && (
          <>
            <Html position={KATHMANDU.clone().multiplyScalar(1.16)} center occlude={occluders} className="pointer-events-none hidden select-none md:block">
              {/* offset right of the dot (md+) so the chip clears the story
                  card and sits over the dark globe; on phones the card overlays
                  the globe anyway — an offset would push the chip offscreen */}
              <span className="flex items-center gap-2 whitespace-nowrap rounded-full border border-ink/15 bg-bg/70 px-3 py-1 t-label text-ink backdrop-blur-sm shadow-[0_2px_14px_rgba(0,0,0,0.55)] md:ml-44">
                <span className="animate-soft-breath h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
                Nepal
              </span>
            </Html>
            <Html position={DALLAS.clone().multiplyScalar(1.16)} center occlude={occluders} className="pointer-events-none hidden select-none md:block">
              <span className="flex items-center gap-2 whitespace-nowrap rounded-full border border-ink/15 bg-bg/70 px-3 py-1 t-label text-ink backdrop-blur-sm shadow-[0_2px_14px_rgba(0,0,0,0.55)]">
                <span className="animate-soft-breath h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
                USA
              </span>
            </Html>
          </>
        )}

        <mesh ref={ship} position={KATHMANDU.clone().multiplyScalar(1.01)}>
          <sphereGeometry args={[0.026, 16, 16]} />
          <meshBasicMaterial color={BRIGHT} toneMapped={false} transparent />
        </mesh>
      </group>
    </group>
  );
}
