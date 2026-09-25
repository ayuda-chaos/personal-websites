"use client";

/**
 * v25 THE BRONZE DOOR — the villa's own pivot door, standing alone in the
 * gate's interference field. The door you enter through IS the door you later
 * knock on (HomeScene). Enter swings it on its pivot and the whole assembly
 * travels past the camera — the pass-through — while GateField's aperture
 * opens beneath. CameraRig and GateChoreo are untouched.
 *
 * Laws of this file:
 * - EVERY material is `transparent + depthTest:false + depthWrite:false` with
 *   renderOrder 101–104: GateField's veil (renderOrder 100, depthTest false)
 *   paints over the whole opaque queue, so an opaque door would silently
 *   vanish under it. Painter's order: glow 101 → slats/frame 102 → leaf 103 →
 *   seam 104 (the leaf swings TOWARD camera, so it never needs occlusion).
 * - The field uses a delayed collapse curve, but the physical hinge must answer
 *   immediately. The visitor should see weight and causality before the veil
 *   opens, then travel through the same doorway without a visual cut.
 * - metalness ≤ 0.7: with no metalness map, pure metal has no diffuse and
 *   boots black during the async HDR load window.
 * - Zero texture fetches — the gate is the first paint; this file must never
 *   suspend. Procedural colors tuned to the villa's textured result.
 * - Geometry literals mirror buildHouseGeometries()'s door/slat/jamb numbers
 *   (houseGeometry.ts ~306, 350-363) recentered on the opening — change both.
 */

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useWorld } from "@/components/world/WorldProvider";
import { GATE_DOOR_HOVER, GATE_STAGE } from "@/components/world/gateBridge";
import {
  DOOR_SIZE,
  pushBox,
  collectParts,
  type PartsBag,
} from "@/components/world/scenes/houseGeometry";

// Opening center in villa space: x 1.2, y (0.15+1.28)/2, z ≈ the pivot plane.
const CY = 0.715;
const SLAT_PITCH = 0.089;

export function GateDoor() {
  const world = useWorld();
  const group = useRef<THREE.Group>(null);
  const door = useRef<THREE.Group>(null);
  const woodMat = useRef<THREE.MeshStandardMaterial>(null);
  const bronzeMat = useRef<THREE.MeshStandardMaterial>(null);
  const leafMat = useRef<THREE.MeshStandardMaterial>(null);
  const handleMat = useRef<THREE.MeshStandardMaterial>(null);
  const glowMat = useRef<THREE.MeshBasicMaterial>(null);
  const seamMat = useRef<THREE.MeshBasicMaterial>(null);
  const stoneMat = useRef<THREE.MeshStandardMaterial>(null);
  const { viewport } = useThree();
  const reportedReady = useRef(false);

  useEffect(() => {
    const setGateReady = world.setGateReady;
    return () => setGateReady(false);
  }, [world.setGateReady]);

  const geoms = useMemo(() => {
    const parts: PartsBag<"wood" | "bronze" | "stone"> = { wood: [], bronze: [], stone: [] };
    // wood-slat slivers, the villa's own asymmetry: 4 full left, 3 full
    // right, 7 short over the door (x = 0.58 + i·pitch in villa space)
    for (let i = 0; i < 14; i++) {
      const x = 0.58 + i * SLAT_PITCH - 1.2;
      const overDoor = x > -0.3 && x < 0.3;
      if (overDoor) pushBox(parts, "wood", 0.055, 0.16, 0.06, x, 1.35 - CY, 0.01);
      else pushBox(parts, "wood", 0.055, 1.26, 0.06, x, 0.8 - CY, 0.01);
    }
    // bronze jambs + header (houseGeometry:361-363, recentered)
    pushBox(parts, "bronze", 0.035, 1.16, 0.06, -0.265, 0.73 - CY, 0.005);
    pushBox(parts, "bronze", 0.035, 1.16, 0.06, 0.265, 0.73 - CY, 0.005);
    pushBox(parts, "bronze", 0.56, 0.035, 0.06, 0, 1.28 - CY, 0.005);
    // the stone threshold around the door — piers, lintel, and step
    pushBox(parts, "stone", 0.12, 1.44, 0.32, -0.71, 0.095, -0.14);
    pushBox(parts, "stone", 0.12, 1.44, 0.32, 0.66, 0.095, -0.14);
    pushBox(parts, "stone", 1.49, 0.08, 0.32, -0.025, 0.775, -0.14);
    pushBox(parts, "stone", 1.49, 0.08, 0.58, -0.025, -0.59, 0.08);
    return collectParts(parts);
  }, []);
  useEffect(() => () => Object.values(geoms).forEach((g) => g.dispose()), [geoms]);

  const brights = useMemo(
    () => ({
      glow: new THREE.Color("#E9C27E").multiplyScalar(2.0),
      seam: new THREE.Color("#E9C27E").multiplyScalar(2.2),
    }),
    [],
  );

  // The DOM ↔ 3D handoff switch. Keep the CSS threshold visible until the
  // modeled doorway has reached an actual frame; mounting a canvas alone does
  // not mean it has painted. This prevents both entrances from appearing
  // during a slow first load.
  useEffect(() => {
    if (world.gatePhase === "open") {
      document.documentElement.classList.remove("gate-3d");
    }
  }, [world.gatePhase]);
  // Keep the 3D handoff intact when pending becomes diving. Removing it in
  // that transition's cleanup briefly flashed the static doorway on phones.
  useEffect(() => () => document.documentElement.classList.remove("gate-3d"), []);

  useFrame((state) => {
    const g = group.current;
    if (!g || world.gatePhase === "open") return;
    if (!reportedReady.current) {
      reportedReady.current = true;
      world.setGateReady(true);
    }
    // the DOM threshold hands off only once the modeled door is VISIBLE —
    // gateReady fires on the first (invisible, arrive=0) frame, so the
    // crossfade waits for the condensation to be underway
    const arr = world.arrive.get();
    if (arr > 0.22 && !document.documentElement.classList.contains("gate-3d")) {
      document.documentElement.classList.add("gate-3d");
    }
    const raw = THREE.MathUtils.clamp(world.dive.get(), 0, 1);
    const d = Math.pow(raw, 2.6);

    // the swing — the knock's own axis and sign, wider (you're walking in)
    // Begin the swing as soon as the visitor acts. The field still collapses
    // before its aperture opens, but the door gives immediate spatial feedback.
    const hinge = THREE.MathUtils.smootherstep(d, 0.004, 0.78);
    if (door.current) door.current.rotation.y = -hinge * 1.46;

    // the doorway floods as it swings, then hands off to transparency so the
    // estate condenses through the opening instead of behind a gold slab
    const flood =
      THREE.MathUtils.smoothstep(d, 0.05, 0.35) * (1 - THREE.MathUtils.smoothstep(d, 0.5, 0.78));

    // the pass-through: the DOOR travels past the camera (CameraRig contract
    // stays byte-identical — its push curve returns to 0 at dive 1)
    const pt = THREE.MathUtils.smootherstep(d, 0.25, 1);
    const ptE = pt * pt * (3 - 2 * pt);
    // the DOM stage's measured interval — the door fills it at rest and
    // eases back to centre as it travels past the camera
    const S = (GATE_STAGE.height * viewport.height) / 1.48;
    g.scale.setScalar(S * (1 + ptE * 0.25) * (0.94 + 0.06 * arr));
    // the doorway condenses upward out of the medium (omswami's elements
    // rise into place) — then eases back to centre on the pass-through
    g.position.set(
      (GATE_STAGE.x - 0.5) * viewport.width * (1 - ptE),
      (0.5 - GATE_STAGE.y) * viewport.height * (1 - ptE) - (1 - arr) * 0.38,
      ptE * 9.2,
    );

    // dissolve WITH the field (its exact fade window) — also hides any
    // near-plane clipping of the swung leaf at the very end
    const fade = (1 - THREE.MathUtils.smoothstep(d, 0.88, 1)) * arr;
    for (const m of [woodMat, bronzeMat, leafMat, handleMat, stoneMat]) {
      if (m.current) m.current.opacity = fade;
    }
    if (glowMat.current) glowMat.current.opacity = flood * 0.32 * fade;

    // the seam breathes on the gate's 4.6s rhythm; hovering "Come in" holds
    // it bright and still (the observer gesture, via gateBridge)
    const t = state.clock.elapsedTime;
    const breath = GATE_DOOR_HOVER.on ? 1 : 0.62 + 0.3 * Math.sin((t * Math.PI * 2) / 4.6);
    if (seamMat.current) seamMat.current.opacity = breath * fade;
  });

  if (world.gatePhase === "open") return null;

  return (
    <group ref={group}>
      {/* the stone threshold — piers and step the doorway stands in */}
      <mesh geometry={geoms.stone} renderOrder={101} frustumCulled={false}>
        <meshStandardMaterial
          ref={stoneMat}
          color="#B2A28F"
          roughness={0.88}
          metalness={0.02}
          envMapIntensity={0.6}
          transparent
          depthTest={false}
          depthWrite={false}
          dithering
        />
      </mesh>
      {/* warm interior light just inside the doorway (villa recipe) */}
      <mesh position={[0, -0.015, -0.06]} renderOrder={101} frustumCulled={false}>
        <planeGeometry args={[0.52, 1.12]} />
        <meshBasicMaterial
          ref={glowMat}
          color={brights.glow}
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh geometry={geoms.wood} renderOrder={102} frustumCulled={false}>
        <meshStandardMaterial
          ref={woodMat}
          color="#7A5031"
          roughness={0.8}
          metalness={0.03}
          envMapIntensity={0.4}
          transparent
          depthTest={false}
          depthWrite={false}
          dithering
        />
      </mesh>
      <mesh geometry={geoms.bronze} renderOrder={102} frustumCulled={false}>
        <meshStandardMaterial
          ref={bronzeMat}
          color="#B18A5F"
          roughness={0.48}
          metalness={0.42}
          envMapIntensity={1.0}
          transparent
          depthTest={false}
          depthWrite={false}
          dithering
        />
      </mesh>
      {/* the pivot door — hinge at the villa's DOOR_PIVOT, recentered */}
      <group ref={door} position={[-0.25, -0.015, 0]}>
        <mesh position={[DOOR_SIZE[0] / 2, 0, 0]} renderOrder={103} frustumCulled={false}>
          <boxGeometry args={DOOR_SIZE} />
          <meshStandardMaterial
            ref={leafMat}
            color="#514845"
            roughness={0.42}
            metalness={0.32}
            envMapIntensity={1.15}
            transparent
            depthTest={false}
            depthWrite={false}
            dithering
          />
        </mesh>
        {/* recessed face: a second depth plane makes the pivot read as a
            crafted architectural door before the HDR environment arrives. */}
        <mesh position={[DOOR_SIZE[0] / 2, 0, 0.034]} renderOrder={103} frustumCulled={false}>
          <boxGeometry args={[DOOR_SIZE[0] - 0.07, DOOR_SIZE[1] - 0.11, 0.008]} />
          <meshStandardMaterial
            color="#312d30"
            roughness={0.58}
            metalness={0.18}
            transparent
            depthTest={false}
            depthWrite={false}
            dithering
          />
        </mesh>
        <mesh position={[DOOR_SIZE[0] - 0.075, 0, 0.032]} renderOrder={103} frustumCulled={false}>
          <boxGeometry args={[0.014, 0.34, 0.014]} />
          <meshStandardMaterial
            ref={handleMat}
            color="#D0A46D"
            roughness={0.32}
            metalness={0.48}
            envMapIntensity={1.0}
            transparent
            depthTest={false}
            depthWrite={false}
            dithering
          />
        </mesh>
      </group>
      {/* the under-door seam — lit from within before you enter */}
      <mesh position={[0, -0.545, 0.05]} renderOrder={104} frustumCulled={false}>
        <planeGeometry args={[0.66, 0.012]} />
        <meshBasicMaterial
          ref={seamMat}
          color={brights.seam}
          transparent
          opacity={0.85}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
