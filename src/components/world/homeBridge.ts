import type { RoomHash } from "@/types";

/**
 * The bridge between the home scene (canvas) and the home stage (DOM).
 * The canvas is pointer-events-none and stacks under the page, so all
 * interactive hotspots are real DOM in Hero.tsx; the scene projects each
 * window's screen position into ANCHORS every frame and reads HOVER/DIVE
 * back. Module-scope mutables, written in rAF — never React state.
 */

export type Anchor = {
  x: number; // px, viewport space
  y: number;
  /** 0..1 — group visibility × how much the window faces the camera. */
  vis: number;
  /** px — projected window height, sizes the hotspot. */
  size: number;
};

export const HOME_ANCHORS: Partial<Record<RoomHash | "door", Anchor>> = {};

// dev aid: the projected hotspots are invisible DOM, so expose the live anchor
// table for console/CDP numeric checks (does each window land where it glows?)
if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
  (window as unknown as Record<string, unknown>).__homeAnchors = HOME_ANCHORS;
}

/** DOM writes this on hotspot enter/leave; the scene flares that window. */
export const HOME_HOVER: { hash: RoomHash | "door" | null } = { hash: null };

/** DOM writes this on window click; the scene plays the dive-in zoom. */
export const HOME_DIVE: { hash: RoomHash | null; at: number } = {
  hash: null,
  at: 0,
};

/** The knock (2026-07-23): Hero.tsx opens/closes this (v34 — it was the
 *  retired Foyer's); the scene swings the villa's pivot door and floods the
 *  doorway with light. */
export const HOME_KNOCK: { open: 0 | 1; at: number } = { open: 0, at: 0 };

/** The open house (v34, the teardown view). DOM sets `open`; the scene damps
 *  its explode value toward it — floors lift, walls go to x-ray glass, the
 *  rooms light inside — and writes the damped value back into `ex` every
 *  frame so the DOM callouts can wait for the house to finish opening. */
export const HOME_OPEN: { open: 0 | 1; ex: number } = { open: 0, ex: 0 };

/* Mutations live here, not in components — the react-hooks compiler forbids
   component code from writing module state directly. */
export function setHomeHover(hash: RoomHash | "door" | null) {
  HOME_HOVER.hash = hash;
}
export function beginHomeDive(hash: RoomHash) {
  HOME_DIVE.hash = hash;
  HOME_DIVE.at = performance.now();
}
export function clearHomeDive() {
  HOME_DIVE.hash = null;
}
export function clearAnchors() {
  for (const k of Object.keys(HOME_ANCHORS) as (RoomHash | "door")[]) {
    delete HOME_ANCHORS[k];
  }
}
export function writeAnchor(key: RoomHash | "door", a: Anchor) {
  HOME_ANCHORS[key] = a;
}
export const HOME_STAGE = { on: false, y: 0.5, height: 0.34 };
export function setHomeStage(on: boolean, y = 0.5, height = 0.34) {
  HOME_STAGE.on = on;
  HOME_STAGE.y = y;
  HOME_STAGE.height = height;
}
export function beginKnock() {
  HOME_KNOCK.open = 1;
  HOME_KNOCK.at = performance.now();
}
export function endKnock() {
  HOME_KNOCK.open = 0;
  HOME_KNOCK.at = performance.now();
}
export function setHomeOpen(open: boolean) {
  HOME_OPEN.open = open ? 1 : 0;
}
export function writeHomeOpenProgress(ex: number) {
  HOME_OPEN.ex = ex;
}

/** The five-element sanctuary (v35): GroundsScene projects each element's
 *  focal point every frame; Hero's hotspot overlay rides them for the
 *  pointer-only hover chips. Its own table — clearAnchors() wipes the house's
 *  wholesale while the villa is down, and the sanctuary has its own presence. */
export type ElementKey = "earth" | "water" | "fire" | "air" | "space";
export const ELEMENT_ANCHORS: Partial<Record<ElementKey, Anchor>> = {};
export function writeElementAnchor(key: ElementKey, a: Anchor) {
  ELEMENT_ANCHORS[key] = a;
}
export function clearElementAnchors() {
  for (const k of Object.keys(ELEMENT_ANCHORS) as ElementKey[]) delete ELEMENT_ANCHORS[k];
}
/** Where the sanctuary may begin (v35): Hero measures the ThoughtCard's right
 *  edge (viewport px) so the terrace starts just past it — the left column's
 *  height varies by viewport, and a frustum-relative guess sat the terrace
 *  behind the card (measured: hidden at 1440×900). 0 = not measured yet. */
export const SANCTUARY_SLOT: { left: number } = { left: 0 };
export function setSanctuarySlot(left: number) {
  SANCTUARY_SLOT.left = left;
}
