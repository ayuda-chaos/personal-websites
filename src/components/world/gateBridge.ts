// The gate's DOM → canvas hover signal (homeBridge mold: module state,
// exported mutators only). Its own tiny module on purpose: Gate.tsx lives in
// the pre-paint DOM bundle and must never import three via GateDoor.
export const GATE_DOOR_HOVER: { on: 0 | 1 } = { on: 0 };

export function setGateDoorHover(on: boolean) {
  GATE_DOOR_HOVER.on = on ? 1 : 0;
}

// the DOM stage's normalized rect (viewport fractions) — Gate.tsx measures,
// GateDoor/GateField read, so the modeled door lands exactly where the DOM
// reserved space for it
export const GATE_STAGE = { x: 0.5, y: 0.5, height: 0.34 };
export function setGateStage(x: number, y: number, height: number) {
  GATE_STAGE.x = x;
  GATE_STAGE.y = y;
  GATE_STAGE.height = height;
}
