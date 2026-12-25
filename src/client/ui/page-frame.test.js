import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cssRules, declaredValue } from '../../test-support/css-rules.js';
import { MOBILE_LAYOUT_QUERY } from './mobile-layout.js';

const PAGE_ROOTS = ['.rb-landing__page', '.rb-legal', '.rb-workspace', '.rb-poker'];
const BUTTONS = ['.rb-btn', '.rb-icon-btn', '.rb-choice-chip'];
const FULL_TARGET = 'var(--control-touch)';

// docs/ui-standard.md, "Touch": on phones and touch tablets every control is at least 44px.
test('on touch screens every button of every page outside the board is a full touch target', () => {
  const css = readFileSync(new URL('./page-frame.css', import.meta.url), 'utf8');
  const [, touch = ''] = css.split(`@media ${MOBILE_LAYOUT_QUERY} {`);
  const rule = cssRules(touch.slice(0, touch.lastIndexOf('}'))).find(({ selector }) => BUTTONS.every((name) => selector.includes(name)));
  assert.ok(rule, 'one rule sizes all three kinds of button');
  for (const root of PAGE_ROOTS) assert.ok(rule.selector.includes(root), root);
  for (const side of ['min-width', 'min-height']) assert.equal(declaredValue(rule, side), FULL_TARGET, side);
});
