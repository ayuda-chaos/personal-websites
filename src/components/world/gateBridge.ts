// The gate's DOM → canvas hover signal (homeBridge mold: module state,
// exported mutators only). Its own tiny module on purpose: Gate.tsx lives in
// the pre-paint DOM bundle and must never import three via GateDoor.
export const GATE_DOOR_HOVER: { on: 0 | 1 } = { on: 0 };

export function setGateDoorHover(on: boolean) {
  GATE_DOOR_HOVER.on = on ? 1 : 0;
}
