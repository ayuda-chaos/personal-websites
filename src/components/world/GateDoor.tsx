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
 *   (houseGeometry.ts — the skin opening + the slat/jamb loop) recentered on
 *   the opening — change both. The leaf, pivot, seam, doorway glow and ALL
 *   hardware import the villa's own constants + buildDoorHardware(), so those
 *   can't drift at all.
 * - v34 (teardown pass, built against a real bronze pivot door): a true
 *   offset pivot (PIVOT_INSET in from the hinge edge — the tail swings back
 *   as the leaf opens), top + floor pivot plates, a bronze threshold strip,
 *   a round pull bar on standoffs on BOTH faces, the seam IN the gap under
 *   the leaf. The proud face panel is gone (it floated off the leaf and was
 *   never faded). With depthTest off, painter's order decides what's in
 *   front — so the hardware face turned AWAY from the camera is re-ordered
 *   under the leaf every frame. Big-surface metal rides teardown's numbers:
 *   roughness ≥ 0.45, envMapIntensity ≈ 0.5–0.6.
 */

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useWorld } from "@/components/world/WorldProvider";
import { GATE_DOOR_HOVER, GATE_STAGE } from "@/components/world/gateBridge";
import {
  DOOR_LEAF_X,
  DOOR_PIVOT,
  DOOR_SIZE,
  DOORWAY_POS,
  SEAM_POS,
  SEAM_SIZE,
  buildDoorHardware,
  pushBox,
  collectParts,
  type PartsBag,
} from "@/components/world/scenes/houseGeometry";

// Opening center in villa space: x 1.2, y (0.15+1.28)/2, z ≈ the pivot plane.
const CX = 1.2;
const CY = 0.715;
const CZ = 1.02;
const SLAT_PITCH = 0.089;
// villa space → the gate's opening-centred space
const local = (p: readonly [number, number, number]): [number, number, number] => [
  p[0] - CX,
  p[1] - CY,
  p[2] - CZ,
];
const PIVOT = local(DOOR_PIVOT);
// v35 the door swings INWARD (away from you, into the light — a real front
// door). At rest the leaf draws over the frame (103); once it swings past the
// jambs it draws BEHIND them (101.5, over the glow at 101) — with depthTest
// off, painter's order is the only occlusion there is. Its hardware rides
// ±0.2 around whatever the leaf is.
const LEAF_FRONT = 103;
const LEAF_INSIDE = 101.5;
const ease01 = (x: number) => {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
// a heavy door: ease-in-out cubic (no snap, no bounce)
const heavy = (x: number) => {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

export function GateDoor() {
  const world = useWorld();
  const group = useRef<THREE.Group>(null);
  const door = useRef<THREE.Group>(null);
  const woodMat = useRef<THREE.MeshStandardMaterial>(null);
  const bronzeMat = useRef<THREE.MeshStandardMaterial>(null);
  const leafMat = useRef<THREE.MeshStandardMaterial>(null);
  const handleMat = useRef<THREE.MeshStandardMaterial>(null);
  const handleBackMat = useRef<THREE.MeshStandardMaterial>(null);
  const plateMat = useRef<THREE.MeshStandardMaterial>(null);
  const hwFront = useRef<THREE.Mesh>(null);
  const leaf = useRef<THREE.Mesh>(null);
  // when Enter was pressed (clock seconds) — the door keeps its OWN time
  const diveAt = useRef(-1);
  const hwBack = useRef<THREE.Mesh>(null);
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
    // the step's top IS the villa's plinth line (0.15 − CY): the jambs stand
    // on it and the leaf clears it by the seam gap (it used to sink 1.5cm in)
    pushBox(parts, "stone", 1.49, 0.08, 0.58, -0.025, -0.605, 0.08);
    return collectParts(parts);
  }, []);
  useEffect(() => () => Object.values(geoms).forEach((g) => g.dispose()), [geoms]);
  const hw = useMemo(() => buildDoorHardware(), []);
  useEffect(() => () => Object.values(hw).forEach((g) => g.dispose()), [hw]);
  const scratch = useMemo(
    () => ({ n: new THREE.Vector3(), p: new THREE.Vector3(), q: new THREE.Quaternion() }),
    [],
  );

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

    // the door's own clock (v35): the dive curve is front-loaded (~65% done
    // in 430ms), which swung the leaf open in ~0.7s — a snap, not a door
    const now = state.clock.elapsedTime;
    if (raw > 0 && diveAt.current < 0) diveAt.current = now;
    if (raw === 0) diveAt.current = -1;
    const e = diveAt.current < 0 ? 0 : now - diveAt.current;
    // 1) unlatch — a 2° give as the latch lets go; 2) the heavy swing, INWARD
    const unlatch = ease01(e / 0.16) * 0.035;
    const swing = heavy((e - 0.16) / 1.3);
    const hinge = unlatch + swing * (1.46 - 0.035);
    if (door.current) {
      door.current.rotation.y = hinge;
      const leafRO = hinge > 0.06 ? LEAF_INSIDE : LEAF_FRONT;
      if (leaf.current) leaf.current.renderOrder = leafRO;
      const RO_OVER = leafRO + 0.2;
      const RO_UNDER = leafRO - 0.2;
      // which face of the leaf the camera sees — that face's bar draws over
      // the leaf, the far face's bar under it (no depth test to sort them)
      door.current.getWorldQuaternion(scratch.q);
      door.current.getWorldPosition(scratch.p);
      scratch.n.set(0, 0, 1).applyQuaternion(scratch.q);
      const frontSeen = scratch.n.dot(scratch.p.sub(state.camera.position).negate()) > 0;
      if (hwFront.current) hwFront.current.renderOrder = frontSeen ? RO_OVER : RO_UNDER;
      if (hwBack.current) hwBack.current.renderOrder = frontSeen ? RO_UNDER : RO_OVER;
    }

    // the doorway floods as it swings, then hands off to transparency so the
    // estate condenses through the opening instead of behind a gold slab
    const flood = THREE.MathUtils.smoothstep(swing, 0.04, 0.5) * (1 - THREE.MathUtils.smoothstep(d, 0.5, 0.78));

    // the pass-through: the DOOR travels past the camera (CameraRig contract
    // stays byte-identical — its push curve returns to 0 at dive 1)
    // the walk-through, on the door's clock: once it stands open, the OPENING
    // comes to you and passes the frame's edges past the viewport
    const pt = THREE.MathUtils.smootherstep(e, 1.0, 2.45);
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
    for (const m of [woodMat, bronzeMat, plateMat, leafMat, handleMat, handleBackMat, stoneMat]) {
      if (m.current) m.current.opacity = fade;
    }
    if (glowMat.current) glowMat.current.opacity = flood * 0.32 * fade;

    // the seam breathes on the gate's 4.6s rhythm; hovering "Come in" holds
    // it bright and still (the observer gesture, via gateBridge)
    const t = state.clock.elapsedTime;
    // (+ the unlatch: the seam flares as the latch lets go)
    const flare = e > 0 ? Math.exp(-Math.pow((e - 0.1) / 0.12, 2)) : 0;
    const breath = Math.max(GATE_DOOR_HOVER.on ? 1 : 0.62 + 0.3 * Math.sin((t * Math.PI * 2) / 4.6), flare);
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
          envMapIntensity={0.5}
          transparent
          depthTest={false}
          depthWrite={false}
          dithering
        />
      </mesh>
      {/* warm interior light just inside the doorway (villa recipe) */}
      <mesh position={local(DOORWAY_POS)} renderOrder={101} frustumCulled={false}>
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
          envMapIntensity={0.55}
          transparent
          depthTest={false}
          depthWrite={false}
          dithering
        />
      </mesh>
      {/* the pivot plates + threshold strip — fixed, on the pivot axis */}
      <mesh position={PIVOT} geometry={hw.fixed} renderOrder={102} frustumCulled={false}>
        <meshStandardMaterial
          ref={plateMat}
          color="#B18A5F"
          roughness={0.48}
          metalness={0.42}
          envMapIntensity={0.55}
          transparent
          depthTest={false}
          depthWrite={false}
          dithering
        />
      </mesh>
      {/* the under-door seam — the light line IN the gap under the leaf, so the
          swinging leaf passes over it instead of it painting over the leaf */}
      <mesh position={local(SEAM_POS)} renderOrder={102.5} frustumCulled={false}>
        <planeGeometry args={SEAM_SIZE} />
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
      {/* the pivot door — on the villa's offset pivot axis, recentered */}
      <group ref={door} position={PIVOT}>
        <mesh ref={leaf} position={[DOOR_LEAF_X, 0, 0]} renderOrder={LEAF_FRONT} frustumCulled={false}>
          <boxGeometry args={DOOR_SIZE} />
          <meshStandardMaterial
            ref={leafMat}
            color="#514845"
            roughness={0.5}
            metalness={0.32}
            envMapIntensity={0.6}
            transparent
            depthTest={false}
            depthWrite={false}
            dithering
          />
        </mesh>
        {/* the pull bar on its standoffs, both faces (a small part — it keeps
            the polished-bronze numbers; the rule is for big surfaces) */}
        <mesh ref={hwFront} geometry={hw.front} renderOrder={LEAF_FRONT + 0.2} frustumCulled={false}>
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
        <mesh ref={hwBack} geometry={hw.back} renderOrder={LEAF_FRONT - 0.2} frustumCulled={false}>
          <meshStandardMaterial
            ref={handleBackMat}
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
    </group>
  );
}
