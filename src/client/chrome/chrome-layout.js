// The board's layout numbers live here only: theme.js turns the ones the stylesheets need into --chrome-* tokens.
/** Floating things keep this distance from the window edge and from each other. */
export const CHROME_INSET_PX = 12;
export const CHROME_BORDER_PX = 1;
/** The zoom bar, the reaction button and the writing-timer button share the bottom row. */
export const FLOATING_CONTROL_H_PX = 36;
/** Banners and countdowns: one 36px button plus even padding. */
export const STATUS_BAR_H_PX = 48;
export const TOPBAR_INSET_PX = CHROME_INSET_PX;
export const TOPBAR_H_PX = 52;
export const TOPBAR_BOTTOM_PX = TOPBAR_INSET_PX + TOPBAR_H_PX;
export const BELOW_TOPBAR_PX = TOPBAR_BOTTOM_PX + CHROME_INSET_PX;
export const TOOLBAR_TOPBAR_CLEARANCE_PX = 52;
export const TOOLBAR_MIN_ANCHOR_PX = TOPBAR_BOTTOM_PX + TOOLBAR_TOPBAR_CLEARANCE_PX;
export const SELECTION_TOOLBAR_GAP_PX = 14;
export const TOP_STACK_GAP_PX = CHROME_INSET_PX;
export const FOLLOW_BANNER_H_PX = STATUS_BAR_H_PX;
export const TIMER_DOCK_H_PX = STATUS_BAR_H_PX;
export const TOP_STACK_ITEM_GAP_PX = 8;
export const DOCK_INSET_PX = CHROME_INSET_PX;
export const DOCK_W_PX = 84;
export const DOCK_TILE_H_PX = 58;
export const DOCK_PADDING_PX = 4;
export const BESIDE_DOCK_PX = DOCK_INSET_PX + DOCK_W_PX + CHROME_INSET_PX;
const BOTTOM_ROW_GAP_PX = 8;
// An open reaction picker lifts the writing countdown one row; a toast stays above it either way.
export const TOAST_BOTTOM_PX = CHROME_INSET_PX + 2 * (STATUS_BAR_H_PX + BOTTOM_ROW_GAP_PX);
export const ZOOM_BUTTON_H_PX = 28;
export const ZOOM_PADDING_PX = (FLOATING_CONTROL_H_PX - ZOOM_BUTTON_H_PX) / 2 - CHROME_BORDER_PX;
export const MINIMAP_W_PX = 220;
export const MINIMAP_H_PX = 132;
export const MINIMAP_PANEL_PADDING_TOTAL_PX = 16;
export const MINIMAP_GRID_PITCH_PX = 10;
export const MINIMAP_BOTTOM_PX = DOCK_INSET_PX + FLOATING_CONTROL_H_PX + CHROME_INSET_PX;
export const CHROME_ICON_SIZE_PX = Object.freeze({ TOOL: 16, TIMER: 18, SMALL: 14 });
export const GRID_PITCH_PX = 24;
export const TOPBAR_ICON_SIZE_PX = Object.freeze({
  ACTION: 16, MENU: 16, CHIP: 12, TOGGLE: 16, BRAND: 18, CROWN: 9,
});

/** The height of the banners and vote timers stacked under the top bar, gaps included. */
export function topStackHeightPx({ bannerCount, timerCount }) {
  const itemCount = bannerCount + timerCount;
  const gaps = Math.max(0, itemCount - 1);
  return bannerCount * FOLLOW_BANNER_H_PX + timerCount * TIMER_DOCK_H_PX
    + gaps * TOP_STACK_ITEM_GAP_PX;
}

export function toolbarAnchorY(rawY, stackHeightPx = 0) {
  const stackClearancePx = stackHeightPx > 0 ? TOP_STACK_GAP_PX + stackHeightPx : 0;
  const minimum = TOOLBAR_MIN_ANCHOR_PX + stackClearancePx;
  return Math.max(rawY, minimum);
}

export const Z = Object.freeze({
  GRID: 0,
  CANVAS: 1,
  DRAWING_LAYER: 2,
  SELECTION_OUTLINE: 24,
  SELECTION_HANDLE: 25,
  SELECTION_TOOLBAR: 30,
  TOOLBAR_POPOVER_BACKDROP: 31,
  TOOLBAR_POPOVER: 32,
  MARQUEE: 35,
  CURSOR_LAYER: 36,
  DOCK: 40,
  TOP_CENTER_STACK: 49,
  TOPBAR: 50,
  // Reaction effects: over the board and its chrome, under popovers, modals and toasts; never takes pointer input.
  REACTION_OVERLAY: 55,
  POPOVER_BACKDROP: 59,
  POPOVER: 60,
  MODAL: 100,
  MODAL_RAISED: 110,
  TOAST: 200,
  REMOTE_SELECTION_LABEL: 2147483644,
  REMOTE_EDITOR_BOX: 2147483645,
  REMOTE_EDITOR_LABEL: 2147483646,
});
