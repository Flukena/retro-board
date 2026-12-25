import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TOKENS } from '../ui/theme.js';
import * as layout from './chrome-layout.js';
import {
  Z, toolbarAnchorY, TOPBAR_BOTTOM_PX, TOPBAR_INSET_PX, TOPBAR_H_PX, TOOLBAR_TOPBAR_CLEARANCE_PX,
  TOP_STACK_GAP_PX, MINIMAP_BOTTOM_PX, DOCK_INSET_PX, TOAST_BOTTOM_PX,
  FOLLOW_BANNER_H_PX, TIMER_DOCK_H_PX, TOP_STACK_ITEM_GAP_PX, topStackHeightPx,
  STATUS_BAR_H_PX, ZOOM_BUTTON_H_PX, ZOOM_PADDING_PX, CHROME_BORDER_PX, FLOATING_CONTROL_H_PX,
} from './chrome-layout.js';

// docs/ui-standard.md, "Board"
const STANDARD_PX = Object.freeze({ topBar: 52, inset: 12, bottomControl: 36, line: 1 });

test('toolbar anchor clears the topbar and preserves anchors above the minimum', () => {
  const minimum = TOPBAR_BOTTOM_PX + TOOLBAR_TOPBAR_CLEARANCE_PX;
  for (const y of [-1000, 0, TOPBAR_BOTTOM_PX]) assert.ok(toolbarAnchorY(y) >= minimum);
  const above = minimum + 1;
  assert.equal(toolbarAnchorY(above), above);
  assert.equal(TOPBAR_BOTTOM_PX, TOPBAR_INSET_PX + TOPBAR_H_PX);
});

test('chrome layers preserve ordering and distinct integer levels', () => {
  const ascending = [Z.GRID, Z.CANVAS, Z.SELECTION_TOOLBAR, Z.CURSOR_LAYER, Z.DOCK,
    Z.TOP_CENTER_STACK, Z.TOPBAR, Z.REACTION_OVERLAY, Z.POPOVER_BACKDROP, Z.POPOVER, Z.MODAL, Z.MODAL_RAISED, Z.TOAST];
  for (let index = 1; index < ascending.length; index += 1) assert.ok(ascending[index] > ascending[index - 1]);
  assert.ok(Z.TOOLBAR_POPOVER > Z.TOOLBAR_POPOVER_BACKDROP);
  assert.ok(Z.TOOLBAR_POPOVER_BACKDROP > Z.SELECTION_TOOLBAR);
  const values = Object.values(Z);
  assert.ok(values.every(Number.isInteger));
  assert.equal(new Set(values).size, values.length);
  assert.ok(Object.isFrozen(Z));
});

test('floating chrome keeps the standard inset, and the bottom controls the standard height', () => {
  assert.equal(TOPBAR_H_PX, STANDARD_PX.topBar);
  assert.equal(CHROME_BORDER_PX, STANDARD_PX.line);
  for (const inset of [TOPBAR_INSET_PX, DOCK_INSET_PX, TOP_STACK_GAP_PX]) assert.equal(inset, STANDARD_PX.inset);
  const zoomBarHeight = ZOOM_BUTTON_H_PX + 2 * (ZOOM_PADDING_PX + CHROME_BORDER_PX);
  assert.equal(zoomBarHeight, STANDARD_PX.bottomControl);
  assert.equal(MINIMAP_BOTTOM_PX, DOCK_INSET_PX + zoomBarHeight + STANDARD_PX.inset, 'the minimap floats one inset above the zoom bar');
});

test('a toast clears the writing countdown, also when an open reaction picker lifts it one row', () => {
  const css = readFileSync(new URL('../writing-timer/writing-timer.css', import.meta.url), 'utf8');
  const [, lift] = css.match(/--rb-writing-timer-lift-px:\s*calc\((.+)\);/);
  const tokensPx = [...lift.matchAll(/var\((--[\w-]+)\)/g)].map(([, name]) => Number.parseFloat(TOKENS.light[name]));
  const liftPx = tokensPx.reduce((sum, px) => sum + px, 0);
  assert.ok(liftPx > FLOATING_CONTROL_H_PX, 'a lifted countdown clears the reaction button');
  const countdownTop = DOCK_INSET_PX + liftPx + STATUS_BAR_H_PX;
  assert.ok(TOAST_BOTTOM_PX > countdownTop, `${TOAST_BOTTOM_PX}px must be above ${countdownTop}px`);
});

test('empty stack preserves the existing toolbar clamp', () => {
  const height = topStackHeightPx({ bannerCount: 0, timerCount: 0 });
  assert.equal(height, 0);
  for (const rawY of [-1000, 0, TOPBAR_BOTTOM_PX, 1000]) {
    assert.equal(toolbarAnchorY(rawY, height), toolbarAnchorY(rawY));
  }
});

test('stack height sums fixed item heights and gaps, and toolbar clears its bottom', () => {
  for (const bannerCount of [0, 1, 2]) {
    for (const timerCount of [0, 1, 3]) {
      const itemCount = bannerCount + timerCount;
      const expected = bannerCount * FOLLOW_BANNER_H_PX + timerCount * TIMER_DOCK_H_PX
        + Math.max(0, itemCount - 1) * TOP_STACK_ITEM_GAP_PX;
      const height = topStackHeightPx({ bannerCount, timerCount });
      assert.equal(height, expected);
      const stackBottom = TOPBAR_BOTTOM_PX + (itemCount > 0 ? TOP_STACK_GAP_PX + expected : 0);
      const minimum = stackBottom + TOOLBAR_TOPBAR_CLEARANCE_PX;
      assert.ok(toolbarAnchorY(0, height) >= minimum);
      assert.equal(toolbarAnchorY(minimum + 1, height), minimum + 1);
    }
  }
});


test('minimap dimensions preserve the model surface and panel padding', () => {
  assert.equal(layout.MINIMAP_W_PX, 220);
  assert.equal(layout.MINIMAP_H_PX, 132);
  assert.equal(layout.MINIMAP_PANEL_PADDING_TOTAL_PX, 16);
});
