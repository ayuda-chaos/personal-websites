import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { RoomHash } from "@/types";

/**
 * The modern glass villa (2026-07-23 v9 — owner: "why cottage look for new
 * modern building??"). Hand-modeled in code: two stacked offset volumes, the
 * upper one cantilevered toward the grounds, floor-to-ceiling glass panes —
 * one per room — a wood-slat entry wall holding a pivot door that really
 * opens (HOME_KNOCK), a terrace, floating steps, a linear flue for the smoke,
 * and a minimal rooftop wind element that still turns with the real wind.
 * Pure module: no React, no randomness, no textures. HOUSE_DIMS is the single
 * source of truth for facade coordinates; geometry merges per material
 * (~5 draw calls). HomeScene owns all light and life.
 */

export const HOUSE_DIMS = {
  // ground volume A
  aHalfW: 1.8,
  aFrontZ: 1.0,
  aBackZ: -1.0,
  aTop: 1.45,
  // deck plate between floors (the horizontal line of the house)
  deckTop: 1.53,
  // upper volume B — cantilevers west past A toward the grounds
  bWest: -2.25,
  bEast: 0.9,
  bFrontZ: 1.1,
  bBackZ: -0.9,
  bTop: 2.62,
  roofTop: 2.74,
  plinthTop: 0.15,
  // v19: glass sits IN the wall, not on it. Each facade's outer 7cm (~13cm
  // real) is a skin of bands + piers with TRUE openings cut around every
  // pane; the skin boxes' cut sides ARE the reveals. Panes recess `recess`
  // behind the outer face (the old `proud` floated them 9cm in FRONT of an
  // uncut wall — inverted from reality, the audit's #1 cartoon tell).
  facadeT: 0.07,
  recess: 0.05,
};
const D = HOUSE_DIMS;

export type Win = {
  hash: RoomHash;
  pos: [number, number, number];
  size: [number, number];
  normal: [number, number, number];
  /** mullion divisions (cols, rows) — (1,1) = frame edges only */
  grid: [number, number];
};

// seven rooms = seven glass panes. Ground curtain wall: work/about, the two
// big living panes. Upper front row: writing/thoughts/links (the study row).
// journey looks west from the cantilever's floating end. mind is the rooftop
// meditation lantern — the inner room floats above everything.
// pane z/x recessed INTO the wall (v19): array shape untouched, so anchors,
// hover, dive and the boot stagger keep working unmodified
export const WINDOWS: Win[] = [
  { hash: "work", pos: [-1.35, 0.78, D.aFrontZ - D.recess], size: [0.75, 1.1], normal: [0, 0, 1], grid: [1, 1] },
  { hash: "about", pos: [-0.45, 0.78, D.aFrontZ - D.recess], size: [0.75, 1.1], normal: [0, 0, 1], grid: [1, 1] },
  { hash: "writing", pos: [-1.85, 2.07, D.bFrontZ - D.recess], size: [0.62, 0.82], normal: [0, 0, 1], grid: [1, 1] },
  { hash: "thoughts", pos: [-1.05, 2.07, D.bFrontZ - D.recess], size: [0.62, 0.82], normal: [0, 0, 1], grid: [1, 1] },
  { hash: "links", pos: [-0.25, 2.07, D.bFrontZ - D.recess], size: [0.62, 0.82], normal: [0, 0, 1], grid: [1, 1] },
  { hash: "journey", pos: [D.bWest + D.recess, 2.07, 0.1], size: [0.7, 0.82], normal: [-1, 0, 0], grid: [1, 1] },
  // v35: the observatory's flat front facet (hex drum, OBS below) holds it
  { hash: "mind", pos: [-1.5, 2.93, 0.026], size: [0.3, 0.22], normal: [0, 0, 1], grid: [1, 1] },
];

// v35 THE KINETIC GLASS PAVILION — the ground floor reads as a glass box:
// besides the two hero bays (work/about), these interior-mapped bays carry no
// room (no anchor, no hover) — the house is lit and lived-in everywhere
export const BAYS: Omit<Win, "hash">[] = [
  { pos: [0.27, 0.78, D.aFrontZ - D.recess], size: [0.5, 1.1], normal: [0, 0, 1], grid: [1, 1] },
  { pos: [-D.aHalfW + D.recess, 0.78, 0.02], size: [1.3, 1.1], normal: [-1, 0, 0], grid: [2, 1] },
];
// the upper volume's kinetic fins — HomeScene turns them to the real sun
export const FINS = {
  x0: D.bWest + 0.12,
  x1: D.bEast - 0.05,
  z: D.bFrontZ + 0.085,
  y: (D.deckTop + D.bTop) / 2,
  h: (D.bTop - D.deckTop) * 0.93,
  // pitch/depth/turn are a VISIBILITY budget: three rooms live behind these
  // fins — at 0.078 pitch and ±0.8 rad they closed over the study row
  // completely (screenshot); now a fin's projected width is ≤ 40% of a bay
  depth: 0.1,
  thick: 0.014,
  pitch: 0.12,
  maxTurn: 0.5,
};
// the floating wing roof: its lit front edge (HomeScene draws the strip)
export const ROOF_EDGE = { x: -0.62, y: 2.668, z: 1.42, w: 3.96 };
// the vestibule the pivot door swings INTO (v35 — the door opens inward)
export const VESTIBULE = { x0: 0.88, x1: 1.52, back: 0.42 };

// ── the open house (v34 — teardown's exploded view) ─────────────────
// The villa is built in four LEVELS so it can come apart: the ground volume
// stays, the upper floor (deck plate + cantilevered volume + terrace) lifts,
// then the roof slab with its solar array and wind fin, then the rooftop
// lantern. LIFT is each level's full rise in house units at explode = 1.
export type HouseLevel = "ground" | "upper" | "roof" | "lantern";
export const HOUSE_LEVELS: HouseLevel[] = ["ground", "upper", "roof", "lantern"];
export const LIFT: Record<HouseLevel, number> = { ground: 0, upper: 0.62, roof: 1.24, lantern: 1.86 };
/** which level each room's pane lives on */
export const WIN_LEVEL: Record<RoomHash, HouseLevel> = {
  work: "ground",
  about: "ground",
  writing: "upper",
  thoughts: "upper",
  links: "upper",
  journey: "upper",
  mind: "lantern",
};
/** depth of the virtual room behind a pane — the SAME number the window
 *  shader's interior mapping raycasts into (uRoom.z), so the lit room volume
 *  the open house reveals is exactly the room the glass has been showing */
export const roomDepth = (w: Win) => THREE.MathUtils.clamp(w.size[0] * 0.85, 0.35, 0.7);
/** each room's interior as a box behind its pane (house-local, unexploded) */
export const ROOM_VOLUMES = WINDOWS.map((w) => {
  const dep = roomDepth(w);
  const side = w.normal[0] !== 0;
  return {
    hash: w.hash,
    level: WIN_LEVEL[w.hash],
    center: [
      w.pos[0] - w.normal[0] * (dep / 2 + 0.01),
      w.pos[1],
      w.pos[2] - w.normal[2] * (dep / 2 + 0.01),
    ] as [number, number, number],
    size: (side ? [dep, w.size[1], w.size[0]] : [w.size[0], w.size[1], dep]) as [number, number, number],
  };
});

// the entry: a real offset-PIVOT door in the slat wall (v34, built against a
// modern bronze pivot door — the gate's GateDoor mirrors every number here).
// Opening: jambs' inner faces at x 0.9525 / 1.4475, plinth 0.15 → header
// underside 1.2625. The leaf is 0.485 wide (≈5mm real clearance each side —
// the old 0.5 leaf was wider than its 0.495 opening and cut into both jambs)
// and stops 0.015 above the plinth: that gap is where the seam light lives.
// The pivot axis sits PIVOT_INSET in from the hinge edge, so the tail swings
// back into the doorway as the leaf opens. Inset ≤ the doorway's depth
// (pivot plane 1.02 → core face 0.93, minus half the leaf) — measured, so the
// tail clears the core (teardown rule 7: fix collisions with a number).
export const DOOR_SIZE: [number, number, number] = [0.485, 1.09, 0.04];
export const PIVOT_INSET = 0.06;
export const DOOR_PIVOT: [number, number, number] = [0.9575 + PIVOT_INSET, 0.71, 1.02]; // pivot axis
/** the leaf's centre, in pivot-local x */
export const DOOR_LEAF_X = DOOR_SIZE[0] / 2 - PIVOT_INSET;
export const DOOR_POS: [number, number, number] = [1.2, 0.7, 1.06]; // hotspot anchor
// the seam: the light line IN the gap under the leaf, flush with its face —
// it stays on the threshold when the door swings (it used to be painted ON
// the leaf and floated in the air once the door opened)
export const SEAM_POS: [number, number, number] = [1.2, 0.1595, 1.04];
export const SEAM_SIZE: [number, number] = [0.47, 0.011];
export const STRIP_POS: [number, number, number] = [1.2, 1.32, 1.065];
// glow quad just inside the doorway — floods when the door swings open (back
// of the swung tail's path, in front of the core face at 0.93)
export const DOORWAY_POS: [number, number, number] = [1.2, 0.7, 0.43];

/** The door's hardware, in pivot-local space (origin on the pivot axis at the
 *  leaf's mid-height): `front`/`back` ride the swing (a round pull bar on two
 *  standoffs per face — separate so the depth-test-free gate door can draw
 *  whichever face is turned away UNDER the leaf), `fixed` stays put (top pivot
 *  plate under the header, floor spindle plate, the bronze threshold strip).
 *  Shared by the villa and the gate so the two doors can never drift apart. */
export function buildDoorHardware(): {
  front: THREE.BufferGeometry;
  back: THREE.BufferGeometry;
  fixed: THREE.BufferGeometry;
} {
  const t = DOOR_SIZE[2] / 2;
  const barX = DOOR_SIZE[0] - PIVOT_INSET - 0.065; // ~12cm in from the free edge
  const face = (side: 1 | -1) => {
    const parts: THREE.BufferGeometry[] = [];
    const bar = new THREE.CylinderGeometry(0.009, 0.009, 0.62, 14);
    bar.translate(barX, 0, side * (t + 0.035 + 0.009));
    parts.push(bar);
    for (const y of [-0.24, 0.24]) {
      const post = new THREE.CylinderGeometry(0.005, 0.005, 0.035, 10);
      post.rotateX(Math.PI / 2);
      post.translate(barX, y, side * (t + 0.0175));
      parts.push(post);
    }
    const merged = mergeGeometries(parts)!;
    parts.forEach((g) => g.dispose());
    return merged;
  };
  const midY = DOOR_PIVOT[1];
  const fixed: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y - midY, z);
    fixed.push(g);
  };
  box(0.03, 0.006, 0.05, 0, 1.2595, 0); // top pivot plate, in the header gap
  box(0.03, 0.006, 0.05, 0, 0.153, 0); // floor spindle plate (2mm proud of the strip — never coplanar)
  box(0.008, 0.011, 0.008, 0, 0.1595, 0); // the spindle the leaf turns on
  // threshold strip across the opening (pivot-local x of the opening centre)
  box(0.495, 0.004, 0.075, 1.2 - DOOR_PIVOT[0], 0.152, 0.015);
  const out = { front: face(1), back: face(-1), fixed: mergeGeometries(fixed)! };
  fixed.forEach((g) => g.dispose());
  return out;
}
// minimal wind element on the roof's front-right corner
export const VANE_POS: [number, number, number] = [0.85, 2.74, 1.0];
// the rooftop observatory (mind's room, v35): a hexagonal drum with a flat
// front facet (a flat pane can't sit on a round drum — the curve bulges in
// front of it), under a faceted dome
export const OBS = { x: -1.5, z: -0.3, r: 0.4, base: 2.76, top: 3.08 };

// the villa is warm WHITE — cream plaster that stands apart from the tan
// clouds and dark ground (owner: "color of the house unique, not same as
// background"); channels stay ≤0.66 so Bloom never catches a wall
export const HOUSE_MATS = {
  concrete: { color: "#A79883", rough: 0.88, metal: 0.02 },
  concreteDark: { color: "#5E564A", rough: 0.92, metal: 0.03 },
  wood: { color: "#6B4E32", rough: 0.75, metal: 0.03 },
  bronze: { color: "#352D25", rough: 0.6, metal: 0.25 },
  deck: { color: "#8F7D63", rough: 0.85, metal: 0.03 },
} as const;
export type HouseMatKey = keyof typeof HOUSE_MATS;
export const HOUSE_MAT_KEYS = Object.keys(HOUSE_MATS) as HouseMatKey[];

// ── shared merge helpers (GroundsScene reuses these) ─────────────────

export type PartsBag<K extends string> = Record<K, THREE.BufferGeometry[]>;

// Legacy per-part scalar UV (GroundsScene still hand-tunes with this —
// signature must not change).
export function scaleUV(g: THREE.BufferGeometry, s: number) {
  const uv = g.getAttribute("uv") as THREE.BufferAttribute | undefined;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * s, uv.getY(i) * s);
  uv.needsUpdate = true;
}

// v19: world-space box projection — ONE texel density for every face of
// every part (the old per-box Math.max(w,h,d) scalar gave each face its own
// density; steps carried ~6× finer grain than the roof — the audit's #3
// cartoon tell). Runs AFTER rotate/translate so grain is also continuous
// across adjacent parts. One ~1m Poly Haven tile ≈ 0.53 world units
// (1 unit ≈ 1.9m — the 1.1-unit door is a 2.1m door).
const DENSITY = 1.9;
export function boxProjectUV(g: THREE.BufferGeometry) {
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const nor = g.getAttribute("normal") as THREE.BufferAttribute;
  const uv = g.getAttribute("uv") as THREE.BufferAttribute | undefined;
  if (!uv || !nor) return;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(nor.getX(i));
    const ny = Math.abs(nor.getY(i));
    const nz = Math.abs(nor.getZ(i));
    let u: number;
    let v: number;
    if (nx >= ny && nx >= nz) {
      u = pos.getZ(i);
      v = pos.getY(i);
    } else if (ny >= nx && ny >= nz) {
      u = pos.getX(i);
      v = pos.getZ(i);
    } else {
      u = pos.getX(i);
      v = pos.getY(i);
    }
    uv.setXY(i, u * DENSITY, v * DENSITY);
  }
  uv.needsUpdate = true;
}

export function pushBox<K extends string>(
  parts: PartsBag<K>,
  key: K,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rotZ = 0,
  rotY = 0,
  rotX = 0,
) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rotX) g.rotateX(rotX);
  if (rotZ) g.rotateZ(rotZ);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  boxProjectUV(g);
  parts[key].push(g);
}

// beveled edges catch the environment light — the "real building" cue.
// segments 4 (was 2): the faceted bevel was visible on the roofline edge.
export function pushRounded<K extends string>(
  parts: PartsBag<K>,
  key: K,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  radius = 0.02,
) {
  const g = new RoundedBoxGeometry(w, h, d, 4, radius);
  g.translate(x, y, z);
  boxProjectUV(g);
  parts[key].push(g);
}

export function collectParts<K extends string>(
  parts: PartsBag<K>,
): Record<K, THREE.BufferGeometry> {
  const out = {} as Record<K, THREE.BufferGeometry>;
  for (const key of Object.keys(parts) as K[]) {
    // mergeGeometries needs a uniform index state
    const normalized = parts[key].map((g) => {
      const ni = g.index ? g.toNonIndexed() : g;
      if (ni !== g) g.dispose();
      return ni;
    });
    const merged = mergeGeometries(normalized, false);
    normalized.forEach((g) => g.dispose());
    if (!merged) throw new Error(`merge failed: ${key}`);
    merged.computeBoundingSphere();
    out[key] = merged;
  }
  return out;
}

// ── facade skins (v19) ───────────────────────────────────────────────
// The outer facadeT of a glazed wall, emitted as bands + piers around TRUE
// openings — the box sides facing each opening ARE the reveals (no extra
// boards needed). `axis` "z" = a front wall (u runs along x); "x" = a side
// wall (u runs along z). `face` is the OUTER surface coordinate, `dir` the
// outward sign along that axis.
type Opening = { u0: number; u1: number; v0: number; v1: number };
function skin(
  parts: PartsBag<HouseMatKey>,
  key: HouseMatKey,
  axis: "z" | "x",
  face: number,
  dir: 1 | -1,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  openings: Opening[],
) {
  const t = D.facadeT;
  const mid = face - (dir * t) / 2;
  const emit = (a: number, b: number, c: number, e: number) => {
    if (b - a < 0.012 || e - c < 0.012) return; // sliver guard
    if (axis === "z") pushBox(parts, key, b - a, e - c, t, (a + b) / 2, (c + e) / 2, mid);
    else pushBox(parts, key, t, e - c, b - a, mid, (c + e) / 2, (a + b) / 2);
  };
  const ops = openings
    .map((o) => ({
      u0: Math.max(o.u0, u0),
      u1: Math.min(o.u1, u1),
      v0: Math.max(o.v0, v0),
      v1: Math.min(o.v1, v1),
    }))
    .sort((a, b) => a.u0 - b.u0);
  let cursor = u0;
  for (const o of ops) {
    emit(cursor, o.u0, v0, v1); // pier before the opening
    emit(o.u0, o.u1, v0, o.v0); // band below it
    emit(o.u0, o.u1, o.v1, v1); // band above it
    cursor = o.u1;
  }
  emit(cursor, u1, v0, v1); // closing pier
}

// a window's skin opening: the pane rect plus a small reveal margin
function winOp(w: Win, m = 0.03): Opening {
  const uc = w.normal[0] !== 0 ? w.pos[2] : w.pos[0];
  return {
    u0: uc - w.size[0] / 2 - m,
    u1: uc + w.size[0] / 2 + m,
    v0: w.pos[1] - w.size[1] / 2 - m,
    v1: w.pos[1] + w.size[1] / 2 + m,
  };
}

// ── the villa ────────────────────────────────────────────────────────

export type HouseGeometries = Record<HouseLevel, Partial<Record<HouseMatKey, THREE.BufferGeometry>>>;

/** The villa, merged per LEVEL × material (v34 — it was per material only,
 *  one ~5-call mesh set that could never come apart). Only level/material
 *  pairs that receive parts exist (mergeGeometries([]) throws). */
export function buildHouseGeometries(): HouseGeometries {
  const bags: Record<HouseLevel, PartsBag<HouseMatKey>> = {
    ground: { concrete: [], concreteDark: [], wood: [], bronze: [], deck: [] },
    upper: { concrete: [], concreteDark: [], wood: [], bronze: [], deck: [] },
    roof: { concrete: [], concreteDark: [], wood: [], bronze: [], deck: [] },
    lantern: { concrete: [], concreteDark: [], wood: [], bronze: [], deck: [] },
  };
  // the level the next parts belong to — set before each block below
  let parts = bags.ground;
  const at = (l: HouseLevel) => {
    parts = bags[l];
  };
  const box = (
    key: HouseMatKey,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    rotZ = 0,
    rotY = 0,
    rotX = 0,
  ) => pushBox(parts, key, w, h, d, x, y, z, rotZ, rotY, rotX);

  const byHash = Object.fromEntries(WINDOWS.map((w) => [w.hash, w])) as Record<
    Win["hash"],
    Win
  >;

  // ── ground level ──
  at("ground");
  // plinth
  pushRounded(parts, "concreteDark", 3.8, D.plinthTop, 2.3, 0, D.plinthTop / 2, 0, 0.02);

  // ground volume A — core pulled back facadeT; its front skin carries the
  // REAL window + door openings (v19)
  // v35: the core is pulled back from the WEST face too (its glass bay) and
  // SPLIT around the vestibule so the pivot door has a real void to swing
  // into: west block | vestibule | east block, plus the back wall + lintel
  const coreFront = D.aFrontZ - D.facadeT;
  const coreW0 = -D.aHalfW + D.facadeT;
  const V = VESTIBULE;
  const coreBox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
    pushRounded(parts, "concrete", x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0.018);
  coreBox(coreW0, V.x0, D.plinthTop, D.aTop, D.aBackZ, coreFront);
  coreBox(V.x1, D.aHalfW, D.plinthTop, D.aTop, D.aBackZ, coreFront);
  coreBox(V.x0, V.x1, D.plinthTop, D.aTop, D.aBackZ, V.back);
  coreBox(V.x0, V.x1, 1.28, D.aTop, V.back, coreFront);
  const bayFront = BAYS[0];
  skin(parts, "concrete", "z", D.aFrontZ, 1, -D.aHalfW, D.aHalfW, D.plinthTop, D.aTop, [
    winOp(byHash.work),
    winOp(byHash.about),
    winOp({ ...bayFront, hash: "work" }),
    // the pivot door's opening runs to the floor (no band below)
    { u0: 0.9, u1: 1.5, v0: D.plinthTop, v1: 1.28 },
  ]);
  // (stops at the front skin — both covering the corner z-fought)
  skin(parts, "concrete", "x", -D.aHalfW, -1, D.aBackZ, D.aFrontZ - D.facadeT, D.plinthTop, D.aTop, [
    winOp({ ...BAYS[1], hash: "work" }),
  ]);

  // ── upper level (rides the deck plate it stands on) ──
  at("upper");
  // deck plate — the long horizontal line; its underside is the cantilever soffit
  pushRounded(parts, "deck", 4.25, D.deckTop - D.aTop, 2.25, (-2.35 + 1.9) / 2, (D.aTop + D.deckTop) / 2, 0.075, 0.018);

  // upper volume B (cantilevered west) — core pulled back on BOTH glazed
  // faces (front + west); skins carry the study row + journey openings
  const bH = D.bTop - D.deckTop;
  pushRounded(
    parts,
    "concrete",
    D.bEast - (D.bWest + D.facadeT),
    bH,
    D.bFrontZ - D.facadeT - D.bBackZ,
    (D.bEast + D.bWest + D.facadeT) / 2,
    D.deckTop + bH / 2,
    (D.bFrontZ - D.facadeT + D.bBackZ) / 2,
    0.022,
  );
  skin(parts, "concrete", "z", D.bFrontZ, 1, D.bWest + D.facadeT, D.bEast, D.deckTop, D.bTop, [
    winOp(byHash.writing),
    winOp(byHash.thoughts),
    winOp(byHash.links),
  ]);
  skin(parts, "concrete", "x", D.bWest, -1, D.bBackZ, D.bFrontZ, D.deckTop, D.bTop, [
    winOp(byHash.journey),
  ]);

  // ── roof level ──
  at("roof");
  // v35 the FLOATING WING: a thin wide slab (top kept at roofTop, so the
  // vane / observatory / anchors never move) that overhangs far west over the
  // cantilever, lifted off the walls by a clerestory gap on slender columns
  const wingT = 0.07;
  pushRounded(parts, "concreteDark", ROOF_EDGE.w, wingT, 2.6, ROOF_EDGE.x, D.roofTop - wingT / 2, 0.12, 0.022);
  for (const [cx, cz] of [
    [D.bWest + 0.06, D.bBackZ + 0.06],
    [D.bWest + 0.06, D.bFrontZ - 0.06],
    [D.bEast - 0.06, D.bBackZ + 0.06],
    [D.bEast - 0.06, D.bFrontZ - 0.06],
  ] as const) {
    const col = new THREE.CylinderGeometry(0.016, 0.016, D.roofTop - wingT - D.bTop, 10);
    col.translate(cx, (D.bTop + D.roofTop - wingT) / 2, cz);
    boxProjectUV(col);
    parts.bronze.push(col);
  }

  // the tech house's solar array — six dark tilted panels on TWO mounting
  // rails per row (v19: they used to hover 7.5cm above the roof on nothing)
  for (let r = 0; r < 2; r++)
    for (let c = 0; c < 3; c++)
      box("bronze", 0.4, 0.022, 0.56, -0.35 + c * 0.46, D.roofTop + 0.045 - r * 0.01, -0.42 + r * 0.62, 0, 0, -0.18);
  for (const rz of [-0.64, -0.2, -0.02, 0.42])
    box("bronze", 1.36, 0.02, 0.035, 0.11, D.roofTop + 0.02, rz);

  // ── back on the ground: the entry ──
  at("ground");
  // wood-slat entry wall on A's front right (slats stop above the door)
  const slatPitch = 0.089;
  for (let i = 0; i < 14; i++) {
    const x = 0.58 + i * slatPitch;
    const overDoor = x > 0.9 && x < 1.5;
    if (overDoor) {
      box("wood", 0.055, 0.16, 0.06, x, 1.35, D.aFrontZ + 0.03);
    } else {
      box("wood", 0.055, 1.26, 0.06, x, D.plinthTop + 0.65, D.aFrontZ + 0.03);
    }
  }
  // bronze door frame (jambs + header)
  box("bronze", 0.035, 1.16, 0.06, 0.935, 0.73, D.aFrontZ + 0.025);
  box("bronze", 0.035, 1.16, 0.06, 1.465, 0.73, D.aFrontZ + 0.025);
  box("bronze", 0.56, 0.035, 0.06, 1.2, 1.28, D.aFrontZ + 0.025);

  // entry steps on a steel stringer blade — cantilevered, not levitating (v19)
  box("concreteDark", 0.55, 0.06, 0.3, 1.2, 0.06, D.aFrontZ + 0.32);
  box("concreteDark", 0.5, 0.06, 0.28, 1.2, -0.03, D.aFrontZ + 0.58);
  box("concreteDark", 0.45, 0.06, 0.26, 1.2, -0.12, D.aFrontZ + 0.82);
  box("bronze", 0.05, 0.07, 0.92, 1.2, -0.05, D.aFrontZ + 0.57, 0, 0, 0.34);

  // terrace railing on A's exposed right top (thin bronze posts + rails) —
  // it stands on the deck plate, so it lifts with the upper level
  at("upper");
  const railTop = D.deckTop + 0.36;
  for (let i = 0; i < 5; i++) {
    box("bronze", 0.02, 0.36, 0.02, 1.0 + i * 0.21, D.deckTop + 0.18, 1.12);
  }
  for (let i = 0; i < 5; i++) {
    box("bronze", 0.02, 0.36, 0.02, 1.84, D.deckTop + 0.18, 1.12 - (i + 1) * 0.4);
  }
  box("bronze", 0.92, 0.022, 0.022, 1.42, railTop, 1.12); // front rail
  box("bronze", 0.022, 0.022, 2.1, 1.84, railTop, 0.07); // side rail

  // the rooftop OBSERVATORY (mind) — a hex drum of six cream panels (the
  // front one is a frame around the pane), on a plinth, under a faceted dome
  at("lantern");
  const O = OBS;
  const apothem = O.r * Math.cos(Math.PI / 6);
  const plinthG = new THREE.CylinderGeometry(O.r + 0.07, O.r + 0.07, 0.04, 6);
  plinthG.rotateY(Math.PI / 6);
  plinthG.translate(O.x, O.base - 0.02, O.z);
  boxProjectUV(plinthG);
  parts.concreteDark.push(plinthG);
  const drumH = O.top - O.base;
  const mindW = WINDOWS[6];
  for (let f = 0; f < 6; f++) {
    const ang = (f * Math.PI) / 3; // facet 0 faces +z (the camera)
    const panel = (w: number, h: number, u: number, v: number) => {
      const g = new THREE.BoxGeometry(w, h, 0.05);
      g.translate(u, v, apothem - 0.025);
      g.rotateY(ang);
      g.translate(O.x, 0, O.z);
      boxProjectUV(g);
      parts.concrete.push(g);
    };
    if (f !== 0) {
      panel(O.r, drumH, 0, O.base + drumH / 2);
      continue;
    }
    // the front facet frames the mind pane (a TRUE opening — v19's law)
    const pw = mindW.size[0] + 0.03;
    const ph = mindW.size[1] + 0.03;
    const side = (O.r - pw) / 2;
    panel(side, drumH, -(pw + side) / 2, O.base + drumH / 2);
    panel(side, drumH, (pw + side) / 2, O.base + drumH / 2);
    const bot = mindW.pos[1] - ph / 2 - O.base;
    const topH = O.top - (mindW.pos[1] + ph / 2);
    panel(pw, bot, 0, O.base + bot / 2);
    panel(pw, topH, 0, O.top - topH / 2);
  }
  const dome = new THREE.SphereGeometry(O.r + 0.02, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.rotateY(Math.PI / 6);
  dome.translate(O.x, O.top, O.z);
  boxProjectUV(dome);
  parts.bronze.push(dome);

  // window sills under the front panes — proud drip lips past the facade
  // face now that the glass recesses (v19)
  for (const w of WINDOWS) {
    if (w.normal[0] !== 0 || w.hash === "mind") continue;
    at(WIN_LEVEL[w.hash]);
    box("bronze", w.size[0] + 0.08, 0.03, 0.09, w.pos[0], w.pos[1] - w.size[1] / 2 - 0.045, w.pos[2] + D.recess + 0.005);
  }
  // bronze jamb/header frames for the four frameless panes (v19): the study
  // row + journey read as glowing decals without physical frames
  for (const w of WINDOWS) {
    if (w.hash === "work" || w.hash === "about" || w.hash === "mind") continue;
    at(WIN_LEVEL[w.hash]);
    const [pw, ph] = w.size;
    const f = 0.024;
    if (w.normal[0] === 0) {
      const z = w.pos[2] + 0.02;
      box("bronze", f, ph + f * 2, 0.03, w.pos[0] - pw / 2 - f / 2, w.pos[1], z);
      box("bronze", f, ph + f * 2, 0.03, w.pos[0] + pw / 2 + f / 2, w.pos[1], z);
      box("bronze", pw, f, 0.03, w.pos[0], w.pos[1] + ph / 2 + f / 2, z);
      box("bronze", pw, f, 0.03, w.pos[0], w.pos[1] - ph / 2 - f / 2, z);
    } else {
      // outward along the pane normal (journey faces −x)
      const x = w.pos[0] + w.normal[0] * 0.02;
      box("bronze", 0.03, ph + f * 2, f, x, w.pos[1], w.pos[2] - pw / 2 - f / 2);
      box("bronze", 0.03, ph + f * 2, f, x, w.pos[1], w.pos[2] + pw / 2 + f / 2);
      box("bronze", 0.03, f, pw, x, w.pos[1] + ph / 2 + f / 2, w.pos[2]);
      box("bronze", 0.03, f, pw, x, w.pos[1] - ph / 2 - f / 2, w.pos[2]);
    }
  }
  // real center mullion bars on the two big living panes (their shader grid
  // dropped to 1×1 — the bar is geometry now)
  for (const w of WINDOWS) {
    if (w.hash !== "work" && w.hash !== "about") continue;
    at(WIN_LEVEL[w.hash]);
    box("bronze", 0.02, w.size[1], 0.025, w.pos[0], w.pos[1], w.pos[2] + 0.006);
  }

  const out = {} as HouseGeometries;
  for (const l of HOUSE_LEVELS) {
    const filled = Object.fromEntries(
      Object.entries(bags[l]).filter(([, list]) => list.length > 0),
    ) as PartsBag<HouseMatKey>;
    out[l] = collectParts(filled);
  }
  return out;
}
