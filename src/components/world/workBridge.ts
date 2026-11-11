// The Work gallery's DOM → canvas stage (v37, the homeBridge / gateBridge
// mold: module state, exported mutators only — the react-hooks compiler
// forbids component writes to module state). No three import on purpose.
//
// On phones and portrait screens the Work room is a sideways gallery: each
// slide is a clear window above its plate. WorkGallery measures that window
// and writes it here as VIEWPORT FRACTIONS; WorkScene reads it every frame
// and stands the pieces inside it, so the 3D follows the page instead of
// sitting pinned at the screen's centre under the cards.
//
//   on      the gallery is mounted and measured
//   x, y    the front window's centre (0..1 of the viewport)
//   width   the window's width  (share of the viewport's width)
//   height  the window's height (share of the viewport's height)
//   pitch   one slide's travel  (share of the viewport's width)
export const WORK_STAGE = { on: false, x: 0.5, y: 0.4, width: 0.86, height: 0.36, pitch: 0.89 };

export function setWorkStage(x: number, y: number, width: number, height: number, pitch: number) {
  WORK_STAGE.on = true;
  WORK_STAGE.x = x;
  WORK_STAGE.y = y;
  WORK_STAGE.width = width;
  WORK_STAGE.height = height;
  WORK_STAGE.pitch = pitch;
}

export function clearWorkStage() {
  WORK_STAGE.on = false;
}
