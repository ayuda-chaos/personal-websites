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
 * - Never read world.dive raw — shape it with pow(·, 2.6) (GateField's law).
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
import { GATE_DOOR_HOVER } from "@/components/world/gateBridge";
import {
  DOOR_SIZE,
  pushBox,
  collectParts,
  type PartsBag,
} from "@/components/world/scenes/houseGeometry";

// Opening center in villa space: x 1.2, y (0.15+1.28)/2, z ≈ the pivot plane.
const CY = 0.715;
const OPENING_H = 1.13;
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
  const { viewport } = useThree();

  const geoms = useMemo(() => {
    const parts: PartsBag<"wood" | "bronze"> = { wood: [], bronze: [] };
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

  // the DOM ↔ 3D handoff switch: the DOM door frame stands until this door
  // truly exists on a painted canvas, and returns if the canvas dies
  useEffect(() => {
    if (world.gatePhase === "open") {
      document.documentElement.classList.remove("gate-3d");
      return;
    }
    document.documentElement.classList.add("gate-3d");
    return () => document.documentElement.classList.remove("gate-3d");
  }, [world.gatePhase]);

  useFrame((state) => {
    const g = group.current;
    if (!g || world.gatePhase === "open") return;
    const raw = THREE.MathUtils.clamp(world.dive.get(), 0, 1);
    const d = Math.pow(raw, 2.6);

    // the swing — the knock's own axis and sign, wider (you're walking in)
    const sw = THREE.MathUtils.smoothstep(d, 0.06, 0.52);
    if (door.current) door.current.rotation.y = -sw * 1.75;

    // the doorway floods as it swings, then hands off to transparency so the
    // estate condenses through the opening instead of behind a gold slab
    const flood =
      THREE.MathUtils.smoothstep(d, 0.05, 0.35) * (1 - THREE.MathUtils.smoothstep(d, 0.5, 0.78));

    // the pass-through: the DOOR travels past the camera (CameraRig contract
    // stays byte-identical — its push curve returns to 0 at dive 1)
    const pt = THREE.MathUtils.smoothstep(d, 0.45, 1);
    const ptE = pt * pt;
    const S = (0.42 * viewport.height) / OPENING_H;
    g.scale.setScalar(S * (1 + ptE * 0.25));
    g.position.set(0, -0.35, ptE * 9.2);

    // dissolve WITH the field (its exact fade window) — also hides any
    // near-plane clipping of the swung leaf at the very end
    const fade = 1 - THREE.MathUtils.smoothstep(d, 0.88, 1);
    for (const m of [woodMat, bronzeMat, leafMat, handleMat]) {
      if (m.current) m.current.opacity = fade;
    }
    if (glowMat.current) glowMat.current.opacity = flood * 0.85 * fade;

    // the seam breathes on the gate's 4.6s rhythm; hovering "Come in" holds
    // it bright and still (the observer gesture, via gateBridge)
    const t = state.clock.elapsedTime;
    const breath = GATE_DOOR_HOVER.on ? 1 : 0.62 + 0.3 * Math.sin((t * Math.PI * 2) / 4.6);
    if (seamMat.current) seamMat.current.opacity = breath * fade;
  });

  if (world.gatePhase === "open") return null;

  return (
    <group ref={group} position={[0, -0.35, 0]}>
      {/* warm interior light just inside the doorway (villa recipe) */}
      <mesh position={[0, -0.015, -0.06]} renderOrder={101} frustumCulled={false}>
        <planeGeometry args={[0.52, 1.12]} />
        <meshBasicMaterial
          ref={glowMat}
          color={brights.glow}
          transparent
          opacity={0}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh geometry={geoms.wood} renderOrder={102} frustumCulled={false}>
        <meshStandardMaterial
          ref={woodMat}
          color="#6B4E32"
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
          color="#6E6154"
          roughness={0.5}
          metalness={0.65}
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
            color="#5A5048"
            roughness={0.45}
            metalness={0.7}
            envMapIntensity={1.1}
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
            color="#8A7D6C"
            roughness={0.5}
            metalness={0.65}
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
        <planeGeometry args={[0.66, 0.055]} />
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
