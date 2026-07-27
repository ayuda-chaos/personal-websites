// The desk's deep-open path (homeBridge/sunScrub mold: module state, exported
// mutators only — the react-hooks compiler forbids component writes here).
// AT-01's "open the full desk" calls requestDeskOpen() before traveling: a
// mounted desk hears the event and unfolds now; an unmounted one consumes the
// flag in its mount effect after the hash flip lands.
let pending = false;

export function requestDeskOpen() {
  pending = true;
  window.dispatchEvent(new CustomEvent("desk-open"));
}

export function consumeDeskOpen(): boolean {
  const wanted = pending;
  pending = false;
  return wanted;
}
