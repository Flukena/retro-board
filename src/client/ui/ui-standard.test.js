import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filesUnder } from '../../../scripts/project-files.mjs';
import { cssRules } from '../../test-support/css-rules.js';
import { CHROME_BORDER_PX } from '../chrome/chrome-layout.js';
import { TOKENS } from './theme.js';

// docs/ui-standard.md, "Scale"
const TEXT_SIZES = new Set(['12px', '13px', '14px', '16px', '20px', '28px', '40px']);
const WEIGHTS = new Set(['400', '500', '600', 'normal']);
const CORNERS = new Set(['0', '0px', '6px', '8px', '12px', '16px', '999px', '50%']);
const LINE_HEIGHTS = new Set(['1', '1.3', '1.6']);
const LINE_WIDTHS = new Set(['0', '0px', '1px']);
const FIELD_LINE_WIDTH = '1.5px';
const RING_WIDTH = '2px';
const RING_WIDTHS = new Set([...LINE_WIDTHS, RING_WIDTH]);
const NO_TRACKING = new Set(['normal']);
const NO_CAPITALS = new Set(['none']);
const SHADOW_TOKENS = ['--shadow-pop', '--shadow-modal'];

const INHERITED = new Set(['inherit', 'initial', 'unset']);
const VAR_PATTERN = /var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*))?\)/;
const CLAMP_PATTERN = /^clamp\(\s*([^,]+),.+,\s*([^,)]+)\)$/;
const FONT_WEIGHT_PATTERN = /(?:^|\s)(bold|bolder|lighter|\d{3})(?=\s)/;
const FONT_SIZE_PATTERN = /(?:^|\s)(clamp\(.+?\)|[\d.]+(?:px|em|rem|%))(?=[\s/])/;
const FONT_LINE_HEIGHT_PATTERN = /\/\s*(\S+)/;
const LENGTH_PATTERN = /^-?[\d.]+(?:px|em|rem|%)?$/;
const OUTSIDE_PARENTHESES_SPACE_PATTERN = /\s+(?![^(]*\))/;
const OUTSIDE_PARENTHESES_COMMA_PATTERN = /,(?![^(]*\))/;
const BORDER_PROPERTY_PATTERN = /^border(?:-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?(?:-width)?$/;
const RADIUS_PROPERTY_PATTERN = /^border(?:-[a-z]+)*-radius$/;
const OUTLINE_PROPERTY_PATTERN = /^outline(?:-width)?$/;
const SHADOW_PROPERTY_PATTERN = /^(?:box|text)-shadow$/;
const INLINE_SHAPE_PATTERN = /\b(fontSize|fontWeight|lineHeight|letterSpacing|textTransform|borderRadius|border|outline|boxShadow|textShadow):\s*(?:(['"`])(.*?)\2|([\d.]+))/g;
const UNITLESS_STYLES = new Set(['fontWeight', 'lineHeight']);

/** What a component sets inline, for the custom properties that decide a shape. */
const INLINE_VALUES = new Map([
  ['--rb-chrome-border', [`${CHROME_BORDER_PX}px`]],
  ['--rb-minimap-border', [`${CHROME_BORDER_PX}px`]],
]);

/** Shapes outside the scale, each with its reason. `kind` and `value` narrow an exception to one off-scale value. */
const EXCEPTIONS = [
  {
    name: 'board items', where: /^\.rb-(?:(?:card-overview|sticky(?:-vote)?|winner-medal)(?:--|__|$)|zone(?:$|__(?:surface|chip|title|count)$))/,
    reason: 'the board\'s content: scaled by the zoom and drawn again in the minimap, PNG, PDF and Public Wall',
  },
  {
    name: 'zone header tools', where: /^\.rb-zone__tools \.rb-icon-btn$/, kind: 'text size',
    reason: 'they sit in the zone\'s title row and grow with the title',
  },
  {
    name: 'signals on the board', where: /^(?:RetroBoard|src\/client\/(?:board\/(?:CanvasOverlays|RemoteCollaborationLabels|TextCard)|session\/RemoteCursorLayer))\.jsx/,
    reason: 'selection, marquee, remote cursors and labels sit on the board next to its items',
  },
  { name: 'resize knob', where: /^\[data-mobile-resize/, kind: 'line', value: RING_WIDTH, reason: 'part of the selection signal' },
  {
    name: 'minimap viewport', where: /^\.rb-minimap__viewport$/,
    reason: 'a heavier frame with an inner light keeps "you are here" visible over any board',
  },
  {
    name: 'colour swatches', where: /^\.rb-(?:font-)?color-swatch/, kind: 'line', value: RING_WIDTH,
    reason: 'the ring is what shows the colour and the choice',
  },
  { name: 'result medals', where: /\.rb-results__medal$/, kind: 'shadow', reason: 'the same gold signal the winning cards carry' },
  { name: 'help swatch', where: /^\.rb-help__swatch$/, kind: 'corner', reason: 'a small picture of a sticky' },
  {
    name: 'text fields', where: /[-_.](?:input|field|textarea)\b|\s(?:input|select|textarea)$/, kind: 'line', value: FIELD_LINE_WIDTH,
    reason: 'a heavier line keeps the places to type easy to find',
  },
  { name: 'PIN field', where: /^\.rb-dialog__pin-input$/, kind: 'tracking', reason: 'digits set apart can be checked one by one' },
];

const readRepoFile = (file) => readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8');
const sourceFiles = filesUnder('src');
const styleSheets = sourceFiles.filter((name) => name.endsWith('.css'))
  .map((file) => ({ file, rules: cssRules(readRepoFile(file)) }));
const components = ['RetroBoard.jsx', ...sourceFiles.filter((name) => name.endsWith('.jsx'))]
  .map((file) => ({ file, rules: inlineRules(file, readRepoFile(file)) }));

/** The literal shapes in a component's style objects, in the form of style rules. */
function inlineRules(file, source) {
  return [...source.matchAll(INLINE_SHAPE_PATTERN)].map(([, name, , text, number]) => ({
    selector: file,
    declarations: [[
      name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`),
      text ?? (UNITLESS_STYLES.has(name) ? number : `${number}px`),
    ]],
  }));
}

/** Every value a custom property can take in one theme: its token plus whatever stylesheets redeclare. */
function customPropertyValues(tokens) {
  const values = new Map(INLINE_VALUES);
  const redeclared = styleSheets.flatMap(({ rules }) => rules.flatMap(({ declarations }) => declarations))
    .filter(([name]) => name.startsWith('--'));
  for (const [name, value] of [...Object.entries(tokens), ...redeclared]) {
    values.set(name, [...new Set([...(values.get(name) ?? []), value])]);
  }
  return values;
}

/** The value with every var() replaced, once per combination of possible values. */
function expand(value, properties) {
  const reference = value.match(VAR_PATTERN);
  if (!reference) return [value];
  const [text, name, fallback] = reference;
  const options = properties.get(name) ?? [fallback ?? `unknown ${name}`];
  return options.flatMap((option) => expand(value.replace(text, option), properties));
}

const offScale = (values, scale) => values.filter((value) => !scale.has(value) && !INHERITED.has(value));
const offTextScale = (value) => offScale(value.match(CLAMP_PATTERN)?.slice(1) ?? [value], TEXT_SIZES);

function offFontScale(value) {
  if (INHERITED.has(value)) return [];
  const weight = value.match(FONT_WEIGHT_PATTERN)?.[1] ?? 'normal';
  const size = value.match(FONT_SIZE_PATTERN)?.[1] ?? 'missing size';
  const lineHeight = value.match(FONT_LINE_HEIGHT_PATTERN)?.[1] ?? '1';
  return [...offScale([weight], WEIGHTS), ...offTextScale(size), ...offScale([lineHeight], LINE_HEIGHTS)];
}

/** Every width in a border or outline. One that names no width is off the scale as a whole. */
function offLineScale(value, scale) {
  if (value === 'none') return [];
  const widths = value.split(OUTSIDE_PARENTHESES_SPACE_PATTERN).filter((part) => LENGTH_PATTERN.test(part));
  return offScale(widths.length ? widths : [value], scale);
}

/** Each kind of shape: the properties it covers and the values it rejects. */
const SHAPES = [
  { kind: 'text size', covers: (name) => name === 'font-size', rejects: offTextScale },
  { kind: 'weight', covers: (name) => name === 'font-weight', rejects: (value) => offScale([value], WEIGHTS) },
  { kind: 'font', covers: (name) => name === 'font', rejects: offFontScale },
  { kind: 'line height', covers: (name) => name === 'line-height', rejects: (value) => offScale([value], LINE_HEIGHTS) },
  { kind: 'tracking', covers: (name) => name === 'letter-spacing', rejects: (value) => offScale([value], NO_TRACKING) },
  { kind: 'capitals', covers: (name) => name === 'text-transform', rejects: (value) => offScale([value], NO_CAPITALS) },
  {
    kind: 'corner', covers: (name) => RADIUS_PROPERTY_PATTERN.test(name),
    rejects: (value) => offScale(value.split(OUTSIDE_PARENTHESES_SPACE_PATTERN), CORNERS),
  },
  { kind: 'line', covers: (name) => BORDER_PROPERTY_PATTERN.test(name), rejects: (value) => offLineScale(value, LINE_WIDTHS) },
  { kind: 'ring', covers: (name) => OUTLINE_PROPERTY_PATTERN.test(name), rejects: (value) => offLineScale(value, RING_WIDTHS) },
  {
    kind: 'shadow', covers: (name) => SHADOW_PROPERTY_PATTERN.test(name),
    rejects: (value, tokens) => offScale([value], new Set(['none', ...SHADOW_TOKENS.map((name) => tokens[name])])),
  },
];

/** Off-scale values of one declaration, exceptions included. */
function rejections({ selector, name, value }, { tokens, properties }) {
  const shape = SHAPES.find(({ covers }) => covers(name));
  if (!shape) return [];
  return [...new Set(expand(value, properties).flatMap((resolved) => shape.rejects(resolved, tokens)))]
    .map((rejected) => ({ selector, kind: shape.kind, rejected, text: `${selector} { ${name}: ${value} } → ${shape.kind} ${rejected}` }));
}

/** One rejection per selector of a list, so an excepted selector never covers for the ones beside it. */
const allRejections = (rules, theme) => rules.flatMap(({ selector, declarations }) => selector.split(OUTSIDE_PARENTHESES_COMMA_PATTERN)
  .flatMap((part) => declarations.flatMap(([name, value]) => rejections({ selector: part.trim(), name, value }, theme))));

const exceptionFor = ({ selector, kind, rejected }) => EXCEPTIONS.find((exception) => exception.where.test(selector)
  && (exception.kind ?? kind) === kind && (exception.value ?? rejected) === rejected);

const violations = (rules, theme) => allRejections(rules, theme).filter((rejection) => !exceptionFor(rejection))
  .map(({ text }) => text);

const themes = Object.entries(TOKENS).map(([mode, tokens]) => ({ mode, tokens, properties: customPropertyValues(tokens) }));

for (const { file, rules } of [...styleSheets, ...components].filter((source) => source.rules.length)) {
  test(`${file} stays on the standard scale`, () => {
    for (const theme of themes) assert.deepEqual(violations(rules, theme), [], theme.mode);
  });
}

test('every exception to the standard is still needed', () => {
  const [theme] = themes;
  const used = new Set([...styleSheets, ...components].flatMap(({ rules }) => allRejections(rules, theme)).map(exceptionFor));
  assert.deepEqual(EXCEPTIONS.filter((exception) => !used.has(exception)).map(({ name }) => name), []);
});

test('the scan rejects off-scale values, also behind tokens, in shorthands, in relative units and in JSX', () => {
  const [theme] = themes;
  const REJECTED = [
    'font-size: 11px', 'font-size: 0.85rem', 'font-size: clamp(20px, 3vw, 44px)', 'font-size: var(--sticky-author-font-size)',
    'font: 600 11px var(--font-ui)', 'font: 700 14px/1.6 var(--font-ui)', 'font: 500 14px/1.5 var(--font-ui)', 'font: var(--font-ui)', 'font-weight: 700',
    'letter-spacing: 0.4px', 'text-transform: uppercase', 'border-radius: 10px', 'border-radius: var(--radius-zone)',
    'border-radius: 12px 12px 3px 0', 'border: 1.5px solid var(--border)', 'border-top: 2px dashed red',
    'box-shadow: 0 2px 0 red', 'box-shadow: var(--shadow-sticky)', 'font-size: var(--not-a-token)',
    'border-width: 1px 5px', 'border-width: 0 0 4px 0', 'border: solid red', 'outline: 5px solid red',
    'text-shadow: 0 0 6px red', 'line-height: 1.45', 'font-size: 11px; font-size: 14px',
  ];
  for (const declaration of REJECTED) {
    assert.equal(violations(cssRules(`.probe { ${declaration}; }`), theme).length, 1, declaration);
  }
  const REJECTED_INLINE = [
    'fontSize: 15', 'fontWeight: 800', 'lineHeight: 1.45', "borderRadius: '10px'", "border: '2px solid red'",
    'outline: "5px solid red"', 'fontSize: `11px`', "textShadow: '0 0 6px red'",
  ];
  for (const style of REJECTED_INLINE) {
    assert.equal(violations(inlineRules('Probe.jsx', `<p style={{ ${style} }} />`), theme).length, 1, style);
  }
});

test('an exception covers the board\'s content only, not the controls on it or a selector listed beside it', () => {
  const [theme] = themes;
  const REJECTED = [
    '.rb-modal, .rb-sticky { font-size: 11px; }', '.rb-zone__menu { border-radius: 10px; }',
    '.rb-zone__icon { border-radius: 10px; }', '.rb-zone__tools .rb-icon-btn { border-radius: 10px; }',
    '.rb-zone__tool-popup { box-shadow: 0 2px 0 red; }', '.rb-zonefoo { font-size: 11px; }', '.rb-stickyfoo { font-size: 11px; }',
  ];
  for (const css of REJECTED) assert.equal(violations(cssRules(css), theme).length, 1, css);
});

test('a sheet the scan cannot read in full is an error, not a pass', () => {
  assert.throws(() => cssRules('.a { &:hover { font-size: 11px; } border-radius: 10px; }'), /nested/);
  assert.throws(() => cssRules('.a { color: red; .b { font-size: 11px; } }'), /nested/);
  assert.equal(cssRules('@supports (color: red) { @media (width > 1px) { .a { color: red; } } }').length, 1);
});

test('the scan accepts the scale, inherited values and the listed exceptions', () => {
  const [theme] = themes;
  const ACCEPTED = [
    '.probe { font-size: var(--type-body); font-weight: var(--weight-medium); border-radius: var(--radius-md); }',
    '.probe { font: 500 13px var(--font-ui); border: var(--line-width) solid var(--border); box-shadow: var(--shadow-pop); }',
    '.probe { font: 13px/1.6 var(--font-ui); font-weight: normal; border-radius: var(--radius-lg) var(--radius-lg) 0 0; }',
    '.probe { font: inherit; font-size: clamp(28px, 2.8vw, 40px); border: none; border-radius: inherit; box-shadow: none; }',
    '.probe { line-height: var(--leading-text); outline: 2px solid var(--accent); background: url("data:image/svg+xml;utf8,x"); }',
    '.probe-input { border: var(--field-line-width) solid var(--border); }',
    '.rb-sticky { border-radius: var(--radius-sticky); box-shadow: var(--shadow-sticky); }',
    '.rb-zone { border-radius: var(--radius-zone); }',
  ];
  for (const css of ACCEPTED) assert.deepEqual(violations(cssRules(css), theme), [], css);
  assert.deepEqual(violations(inlineRules('Probe.jsx', "<p style={{ fontSize: 16, borderRadius: 'var(--radius-md)' }} />"), theme), []);
});
