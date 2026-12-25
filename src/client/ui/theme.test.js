import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filesUnder, productionSources } from '../../../scripts/project-files.mjs';
import { stickyCardVars, zoneCardVars, medalLook, ZONE_EDGE_HIT_WIDTH_PX } from '../board/card-look.js';
import { PALETTE } from './palette.js';
import { defineTokens, TOKENS, ZONE_HEADER_SIZE_TOKENS } from './theme.js';
import { compositeOver, contrastRatio } from './color-contrast.js';
import { MIN_NORMAL_TEXT_CONTRAST_RATIO } from '../../test-support/contrast.js';
import { zoneHeaderClearancePx } from '../../domain/zone-title.js';

const REQUIRED_ZONE_EDGE_HIT_WIDTH_PX = 16;
const ZONE_TITLE_INK_CLEARANCE_TOKEN = '--zone-title-ink-clearance';
const NO_INK_CLEARANCE_EM = 0;
const FIXED_AUTO_TITLE_ZONE = { w: 600, h: 400 };
const FIXED_AUTO_TITLE_HEADER_CLEARANCE_PX = 66.4;

test('zone title ink clearance is positive and scales with the font in both themes', () => {
  for (const tokens of Object.values(TOKENS)) {
    const clearance = tokens[ZONE_TITLE_INK_CLEARANCE_TOKEN];
    assert.match(clearance, /^\d*\.?\d+em$/);
    assert.ok(Number.parseFloat(clearance) > NO_INK_CLEARANCE_EM);
  }
});

test('zone title display and editor cancel ink padding with negative block margins', () => {
  for (const selector of ['.rb-zone__label', '.rb-zone__editor']) {
    const declarations = cssDeclarations(selector);
    assert.equal(declarations['padding-block'], `var(${ZONE_TITLE_INK_CLEARANCE_TOKEN})`, selector);
    assert.equal(declarations['margin-block'], `calc(-1 * var(${ZONE_TITLE_INK_CLEARANCE_TOKEN}))`, selector);
  }
});

test('zone title ink clearance preserves the fixed auto-title header clearance', () => {
  assert.equal(zoneHeaderClearancePx(FIXED_AUTO_TITLE_ZONE), FIXED_AUTO_TITLE_HEADER_CLEARANCE_PX);
});

test('both themes expose the 16 world-pixel zone edge hit width from card-look', () => {
  assert.equal(ZONE_EDGE_HIT_WIDTH_PX, REQUIRED_ZONE_EDGE_HIT_WIDTH_PX);
  for (const tokens of Object.values(TOKENS)) {
    assert.equal(tokens['--zone-edge-hit-width'], `${ZONE_EDGE_HIT_WIDTH_PX}px`);
  }
});

const COMPONENT_LOCAL_TOKEN_PREFIX = '--rb-';
const TOKEN_REFERENCE_PATTERN = /var\(\s*(--[\w-]+)/g;
const TEXT_BACKGROUND_PAIRS = [
  ['--sticky-vote-text', '--sticky-vote-bg'],
  ['--brand-tile-fg', '--brand-tile-bg'],
  ['--text', '--bg'],
  ['--text', '--bg-panel'],
  ['--text-mid', '--bg-panel-2'],
  ['--text-muted', '--bg'],
  ['--text-muted', '--bg-panel'],
  ['--text-muted', '--bg-panel-2'],
  ['--text', '--bg-overlay'],
  ['--text-muted', '--bg-overlay'],
  ['--btn-primary-fg', '--btn-primary-bg'],
  ['--btn-primary-fg', '--btn-primary-hover'],
  ['--accent-fg', '--accent'],
  ['--accent-fg', '--accent-strong'],
  ['--accent', '--bg-panel'],
  ['--accent-text', '--accent-bg'],
  ['--ok-text', '--ok-bg'],
  ['--warn-text', '--warn-bg'],
  ['--danger-fg', '--danger'],
  ['--danger', '--bg-panel'],
  ['--toast-text', '--toast-bg'],
  ['--toast-text', '--toast-warn-bg'],
];

test('theme modes have matching CSS variable keys and are frozen', () => {
  assert.deepEqual(Object.keys(TOKENS.light).sort(), Object.keys(TOKENS.dark).sort());
  assert.ok(Object.keys(TOKENS.light).every((key) => key.startsWith('--')));
  for (const value of [TOKENS, TOKENS.light, TOKENS.dark]) assert.ok(Object.isFrozen(value));
  const a = { '--bg': 'white' };
  const b = { '--bg': 'black' };
  const tokens = defineTokens(a, b);
  assert.equal(Object.isFrozen(a), false);
  for (const value of [tokens, tokens.light, tokens.dark]) assert.ok(Object.isFrozen(value));
});

test('token definitions reject missing, extra, invalid keys and non-plain objects', () => {
  assert.throws(() => defineTokens({ '--bg': 'white' }, {}), /missing.*--bg/i);
  assert.throws(() => defineTokens({}, { '--extra': 'black' }), /extra.*--extra/i);
  assert.throws(() => defineTokens({ bg: 'white' }, { bg: 'black' }), /--/);
  for (const invalid of [null, [], 'white', 1, new Date()]) {
    assert.throws(() => defineTokens(invalid, {}), Error);
    assert.throws(() => defineTokens({}, invalid), Error);
  }
});

test('normal text token pairs meet WCAG AA contrast in both modes', () => {
  for (const [mode, tokens] of Object.entries(TOKENS)) {
    for (const [foreground, background] of TEXT_BACKGROUND_PAIRS) {
      assert.ok(Object.hasOwn(tokens, foreground), `${mode}: missing ${foreground}`);
      assert.ok(Object.hasOwn(tokens, background), `${mode}: missing ${background}`);
      const opaqueBackground = compositeOver(tokens[background], tokens['--bg']);
      const ratio = contrastRatio(tokens[foreground], opaqueBackground);
      assert.ok(ratio >= MIN_NORMAL_TEXT_CONTRAST_RATIO,
        `${mode}: ${foreground} on ${background} contrast ${ratio} < ${MIN_NORMAL_TEXT_CONTRAST_RATIO}`);
    }
  }
});

test('JSX, HTML and CSS token references resolve in both theme modes', () => {
  const sourceFiles = filesUnder('src').filter(name => name.endsWith('.jsx') || name.endsWith('.css'));
  const scannedFiles = ['RetroBoard.jsx', 'index.html', ...sourceFiles];
  const unresolved = [];
  for (const file of scannedFiles) {
    const source = readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8');
    const references = new Set([...source.matchAll(TOKEN_REFERENCE_PATTERN)].map((match) => match[1]));
    for (const name of references) {
      if (name.startsWith(COMPONENT_LOCAL_TOKEN_PREFIX)) continue;
      for (const [mode, tokens] of Object.entries(TOKENS)) {
        if (!Object.hasOwn(tokens, name)) unresolved.push(`${file}: ${mode} missing ${name}`);
      }
    }
  }
  assert.deepEqual(unresolved, [], `Unresolved theme tokens:\n${unresolved.join('\n')}`);
});

const CARD_MODE_TOKENS = ['--zone-fill-alpha', '--shadow-sticky', '--shadow-sticky-flat', '--sticky-vote-bg', '--sticky-vote-text'];
const CARD_SHARED_TOKENS = [
  '--sticky-ink', '--sticky-vote-idle-bg', '--sticky-vote-idle-text',
  '--sticky-placeholder', '--zone-border-alpha',
  '--selection', '--radius-sticky', '--radius-zone', '--zone-title-shadow',
  '--shadow-winner', '--shadow-winner-peak', '--shadow-medal',
  '--comment-chip-bg', '--comment-chip-shadow', '--hidden-sticky-bg', '--vote-float-shadow',
];

test('board card tokens exist in both modes with fixed selection and mode-specific fill', () => {
  for (const tokens of Object.values(TOKENS)) {
    for (const name of [...CARD_MODE_TOKENS, ...CARD_SHARED_TOKENS]) {
      assert.ok(tokens[name], `Missing card token ${name}`);
    }
    assert.equal(tokens['--selection'], '#2563eb');
    assert.equal(tokens['--radius-sticky'], '3px');
    assert.equal(tokens['--radius-zone'], '24px');
  }
  assert.equal(TOKENS.light['--zone-fill-alpha'], '0.13');
  assert.equal(TOKENS.dark['--zone-fill-alpha'], '0.10');
  for (const name of CARD_SHARED_TOKENS) assert.equal(TOKENS.light[name], TOKENS.dark[name]);
});

// Source-scan owners: these inline producers plus card-look.js and theme.js supplies.
// R26/R27/R28 and every extraction adding an inline --rb-* producer must extend
// this list in the same commit; discovery below rejects an unlisted producer.
const INLINE_BOARD_VARIABLE_OWNERS = [
  'RetroBoard.jsx',
  'src/client/board/DrawingTool.jsx',
  'src/client/board/ImageCard.jsx',
  'src/client/board/MinimapPanel.jsx',
  'src/client/board/MoodCheck.jsx',
  'src/client/board/PhaseBar.jsx',
  'src/client/board/SelectionToolbar.jsx',
  'src/client/board/TextCard.jsx',
  'src/client/board/ZoneCard.jsx',
  'src/client/board/ZoneToolStrip.jsx',
  'src/client/board/card-look.js',
  'src/client/chrome/ToolDock.jsx',
  'src/client/chrome/TopBar.jsx',
  'src/client/chrome/TopCenterStack.jsx',
  'src/client/chrome/ZoomControls.jsx',
  'src/client/poker/PokerFeature.jsx',
  'src/client/poker/RoundSummary.jsx',
  'src/client/poker/SeatReactions.jsx',
  'src/client/public-wall/PublicWallPreview.jsx',
  'src/client/reactions/ReactionOverlay.jsx',
  'src/client/room-lock/RoomLockDialogs.jsx',
  'src/client/session/PublicCreationNotice.jsx',
  'src/client/session/SyncBanner.jsx',
  'src/client/ui/Avatar.jsx',
  'src/client/ui/Modals.jsx',
  'src/client/ui/theme.js',
  'src/client/voting/TimerDock.jsx',
  'src/client/voting/VoteResultsCard.jsx',
];
const INLINE_BOARD_VARIABLE_PATTERN = /['"](--rb-[\w-]+)['"]\s*:/g;

test('every inline board variable producer is in the explicit owner list', () => {
  const producers = productionSources()
    .filter(file => [...readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8')
      .matchAll(INLINE_BOARD_VARIABLE_PATTERN)].length > 0);
  assert.deepEqual(producers.filter(file => !INLINE_BOARD_VARIABLE_OWNERS.includes(file)), [],
    'Extend INLINE_BOARD_VARIABLE_OWNERS in the same commit as each new producer (R26/R27/R28)');
});

test('every component-local board CSS variable has an inline producer', () => {
  const css = readFileSync(new URL('../board/board-cards.css', import.meta.url), 'utf8');
  const supplied = {
    ...stickyCardVars(PALETTE[0]), ...zoneCardVars(PALETTE[0]), ...medalLook(1), ...ZONE_HEADER_SIZE_TOKENS,
  };
  const componentSource = INLINE_BOARD_VARIABLE_OWNERS
    .map((path) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8')).join('\n');
  const inlineNames = new Set([...componentSource.matchAll(INLINE_BOARD_VARIABLE_PATTERN)]
    .map((match) => match[1]));
  for (const [, name] of css.matchAll(TOKEN_REFERENCE_PATTERN)) {
    if (name.startsWith(COMPONENT_LOCAL_TOKEN_PREFIX)) {
      assert.ok(Object.hasOwn(supplied, name) || inlineNames.has(name), `Missing inline producer for ${name}`);
    }
  }
});

test('idle vote text meets AA contrast on its composited background over each pastel', () => {
  for (const [mode, tokens] of Object.entries(TOKENS)) {
    for (const { name, bg } of PALETTE) {
      const background = compositeOver(tokens['--sticky-vote-idle-bg'], bg);
      const ratio = contrastRatio(tokens['--sticky-vote-idle-text'], background);
      assert.ok(ratio >= MIN_NORMAL_TEXT_CONTRAST_RATIO,
        `${mode}: idle vote text on ${name} contrast ${ratio} < ${MIN_NORMAL_TEXT_CONTRAST_RATIO}`);
    }
  }
});

test('minimap viewport and zone preview fills resolve in both modes', () => {
  for (const tokens of Object.values(TOKENS)) {
    for (const name of ['--minimap-viewport-bg', '--zone-preview-bg']) assert.ok(tokens[name]);
  }
});

test('modal appearance tokens resolve in both themes', () => {
  for (const tokens of Object.values(TOKENS)) {
    for (const name of ['--bg-modal-veil', '--bg-elev', '--border', '--radius-lg', '--shadow-modal']) {
      assert.ok(tokens[name], 'Missing modal token ' + name);
    }
  }
});

test('minimap grid and viewport highlight tokens resolve in both modes', () => {
  for (const tokens of Object.values(TOKENS)) {
    assert.equal(tokens['--minimap-grid-pitch'], '10px');
    assert.equal(Object.hasOwn(tokens, '--minimap-panel-blur'), false);
    assert.ok(tokens['--minimap-viewport-highlight']);
  }
  assert.notEqual(TOKENS.light['--minimap-viewport-highlight'], TOKENS.dark['--minimap-viewport-highlight']);
});

test('zone chip keeps design screen dimensions in both themes', () => {
  for (const tokens of Object.values(TOKENS)) {
    assert.equal(tokens['--zone-header-inset'], '14px');
    assert.equal(tokens['--zone-title-font-size'], '32px');
    assert.equal(tokens['--zone-chip-padding'], '6px 14px');
    assert.equal(tokens['--zone-chip-gap'], 'calc(var(--rb-zone-title-size) * 0.25)');
    assert.equal(tokens['--zone-title-line-height'], '1.35');
    assert.equal(tokens['--zone-count-font-size'], '11px');
    assert.equal(tokens['--zone-lock-size'], '0.8125em');
  }
});

test('inline zone tools keep only used geometry tokens in both themes', () => {
  for (const tokens of Object.values(TOKENS)) {
    assert.equal(tokens['--zone-chip-min-width'], 'calc(var(--rb-zone-title-size) * 2.5)');
    assert.equal(tokens['--zone-strip-swatch-size'], 'calc(var(--rb-zone-title-size) * 0.75)');
    for (const name of ['--zone-strip-padding', '--zone-strip-border-width', '--zone-strip-swatch-gap']) {
      assert.equal(Object.hasOwn(tokens, name), false, name + ' is obsolete');
    }
  }
});

test('design C sticky tokens preserve geometry, typography, signals and mode-specific vote paint', () => {
  const shared = {
    '--sticky-padding': '14px', '--radius-sticky': '3px', '--sticky-line-height': '1.5',
    '--sticky-chip-height': '22px', '--comment-chip-padding': '0 7px',
    '--comment-chip-font-size': '11px', '--comment-chip-font-weight': '600',
    '--comment-chip-bg': 'rgba(255,255,255,0.65)', '--comment-chip-text': '#374151',
    '--sticky-vote-min-width': '32px', '--sticky-vote-padding': '0 9px',
    '--sticky-vote-font-size': '12px', '--sticky-vote-font-weight': '700',
    '--sticky-vote-idle-bg': 'rgba(43,33,24,0.08)', '--sticky-vote-idle-text': '#374151',
    '--sticky-vote-open-ring': '0 0 0 1.5px var(--accent)',
    '--sticky-medal-size': '28px', '--sticky-medal-offset': '-13px',
    '--sticky-medal-font-size': '13px', '--sticky-medal-font-weight': '700',
    '--shadow-medal': '0 0 0 2px #fffcf6, 0 4px 10px rgba(0,0,0,0.18)',
    '--shadow-winner': '0 0 0 3px #fbbf24, 0 16px 22px -12px rgba(194,120,3,0.65)',
    '--sticky-hidden-icon-size': '18px', '--sticky-hidden-title-size': '13px',
    '--sticky-hidden-title-weight': '600', '--sticky-hidden-author-size': '11px',
    '--sticky-hidden-author-weight': '500', '--sticky-hidden-text': '#4b5563',
    '--sticky-author-font-size': '11px', '--selection': '#2563eb',
  };
  for (const tokens of Object.values(TOKENS)) {
    for (const [name, value] of Object.entries(shared)) assert.equal(tokens[name], value, name);
    assert.ok(tokens['--font-ui'].includes('Anuphan'));
    assert.ok(tokens['--font-display'].includes('Anuphan'));
  }
  assert.equal(TOKENS.light['--sticky-vote-bg'], '#2b2118');
  assert.equal(TOKENS.light['--sticky-vote-text'], '#ffffff');
  assert.equal(TOKENS.dark['--sticky-vote-bg'], '#f3ebdf');
  assert.equal(TOKENS.dark['--sticky-vote-text'], '#1b1814');
  assert.equal(TOKENS.light['--shadow-sticky'], '0 1px 1px rgba(110,80,40,0.12), 0 16px 18px -14px rgba(110,80,40,0.55)');
  assert.equal(TOKENS.dark['--shadow-sticky'], '0 1px 1px rgba(0,0,0,0.4), 0 18px 20px -14px rgba(0,0,0,0.9)');
});

function cssDeclarations(selector, file = '../board/board-cards.css') {
  const css = readFileSync(new URL(file, import.meta.url), 'utf8');
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const rule = rules.find((match) => match[1].trim() === selector);
  assert.ok(rule, selector);
  return Object.fromEntries(rule[2].split(';').filter((entry) => entry.includes(':')).map((entry) => {
    const separator = entry.indexOf(':');
    return [entry.slice(0, separator).trim(), entry.slice(separator + 1).trim()];
  }));
}

test('sticky CSS consumes design tokens in full and overview paths', () => {
  const contracts = [
    ['.rb-sticky,\n.rb-card-overview', { padding: 'var(--sticky-padding)', 'line-height': 'var(--sticky-line-height)', 'font-family': 'var(--font-ui)' }],
    ['.rb-sticky__comment-chip', { height: 'var(--sticky-chip-height)', padding: 'var(--comment-chip-padding)', border: 'none', 'border-radius': 'var(--radius-pill)', 'font-size': 'var(--comment-chip-font-size)', 'font-weight': 'var(--comment-chip-font-weight)', color: 'var(--comment-chip-text)' }],
    ['.rb-card-overview__vote,\n.rb-sticky__vote-pill', { height: 'var(--sticky-chip-height)', 'min-width': 'var(--sticky-vote-min-width)', padding: 'var(--sticky-vote-padding)', 'font-size': 'var(--sticky-vote-font-size)', 'font-weight': 'var(--sticky-vote-font-weight)', 'font-family': 'var(--font-display)', 'border-radius': 'var(--radius-pill)', border: 'none' }],
    ['.rb-sticky-vote--open', { 'box-shadow': 'var(--sticky-vote-open-ring)' }],
    ['.rb-sticky__hidden', { color: 'var(--sticky-hidden-text)' }],
    ['.rb-sticky__hidden-icon', { width: 'var(--sticky-hidden-icon-size)', height: 'var(--sticky-hidden-icon-size)' }],
    ['.rb-sticky__hidden-title', { 'font-size': 'var(--sticky-hidden-title-size)', 'font-weight': 'var(--sticky-hidden-title-weight)' }],
    ['.rb-sticky__hidden-author', { 'font-size': 'var(--sticky-hidden-author-size)', 'font-weight': 'var(--sticky-hidden-author-weight)', color: 'inherit' }],
    ['.rb-sticky__author', { 'font-size': 'var(--sticky-author-font-size)', color: 'var(--text-muted)', 'text-overflow': 'ellipsis' }],
    ['.rb-winner-medal', { top: 'var(--sticky-medal-offset)', left: 'var(--sticky-medal-offset)', width: 'var(--sticky-medal-size)', height: 'var(--sticky-medal-size)', 'font-size': 'var(--sticky-medal-font-size)', 'font-weight': 'var(--sticky-medal-font-weight)', 'box-shadow': 'var(--shadow-medal)' }],
  ];
  for (const [selector, expected] of contracts) {
    const actual = cssDeclarations(selector);
    for (const [property, value] of Object.entries(expected)) assert.equal(actual[property], value, selector + ' ' + property);
  }
  assert.equal(cssDeclarations('.rb-sticky__editor')['line-height'], 'var(--sticky-line-height)');
  assert.equal(cssDeclarations('.rb-sticky__comment-preview-slide')['text-overflow'], 'ellipsis');
});

const OPEN_VOTE_SIZE_TOKENS = {
  height: ['--sticky-vote-open-height', '32px'],
  'font-size': ['--sticky-vote-open-font-size', '16px'],
  'min-width': ['--sticky-vote-open-min-width', '44px'],
  padding: ['--sticky-vote-open-padding', '0 12px'],
  gap: ['--sticky-vote-open-gap', '6px'],
};
const VOTE_PILL_SELECTOR = '.rb-card-overview__vote,\n.rb-sticky__vote-pill';
const VOTE_SIZE_TRANSITION_TOKEN = '--sticky-vote-size-transition';

test('both themes provide the owner-specified open vote sizes and motion', () => {
  for (const tokens of Object.values(TOKENS)) {
    for (const [name, value] of Object.values(OPEN_VOTE_SIZE_TOKENS)) {
      assert.equal(tokens[name], value, name);
    }
    assert.equal(tokens['--sticky-vote-open-icon-size'], '16px');
    assert.equal(tokens[VOTE_SIZE_TRANSITION_TOKEN], '160ms ease-out');
  }
});

test('open vote pills and icons resize via tokens and animate in both directions', () => {
  const open = cssDeclarations('.rb-sticky-vote--open');
  const pill = cssDeclarations(VOTE_PILL_SELECTOR);
  for (const [property, [token]] of Object.entries(OPEN_VOTE_SIZE_TOKENS)) {
    assert.equal(open[property], `var(${token})`, property);
    assert.ok(pill.transition.includes(`${property} var(${VOTE_SIZE_TRANSITION_TOKEN})`), property);
  }
  const icon = cssDeclarations('.rb-sticky-vote--open .rb-sticky__vote-icon');
  const idleIcon = cssDeclarations('.rb-sticky__vote-icon');
  for (const property of ['width', 'height']) {
    assert.equal(icon[property], 'var(--sticky-vote-open-icon-size)');
    assert.ok(idleIcon.transition.includes(`${property} var(${VOTE_SIZE_TRANSITION_TOKEN})`));
  }
});

test('vote size motion is disabled for reduced motion', () => {
  const css = readFileSync(new URL('../board/board-cards.css', import.meta.url), 'utf8');
  const reducedMotion = css.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*)\}/)?.[1];
  assert.ok(reducedMotion);
  assert.match(reducedMotion, /\.rb-card-overview__vote,\s*\.rb-sticky__vote-pill,\s*\.rb-sticky__vote-icon\s*\{\s*transition: none;/);
});

test('sticky footer reserves vote space and lets author names ellipsize', () => {
  assert.equal(cssDeclarations('.rb-sticky__footer')['flex-shrink'], '0');
  assert.equal(cssDeclarations('.rb-sticky__author')['min-width'], '0');
  assert.equal(cssDeclarations('.rb-sticky__author')['text-overflow'], 'ellipsis');
  assert.equal(cssDeclarations('.rb-sticky__vote-wrap')['flex-shrink'], '0');
});


test('B1 keeps white light canvas, dark canvas and orange signals with independent ink buttons', () => {
  const modes = {
    light: { background: '#ffffff', ink: '#2b2118', foreground: '#fffcf6', hover: '#4d4033', accent: '#c2410c' },
    dark: { background: '#1b1814', ink: '#f3ebdf', foreground: '#1b1814', hover: '#d8cbb8', accent: '#fb923c' },
  };
  for (const [mode, expected] of Object.entries(modes)) {
    const tokens = TOKENS[mode];
    assert.equal(tokens['--bg'], expected.background);
    assert.equal(tokens['--btn-primary-bg'], expected.ink);
    assert.equal(tokens['--btn-primary-fg'], expected.foreground);
    assert.equal(tokens['--btn-primary-border'], expected.ink);
    assert.equal(tokens['--btn-primary-hover'], expected.hover);
    assert.equal(tokens['--accent'], expected.accent);
    assert.equal(tokens['--landing-max-width'], 'none');
    assert.equal(tokens['--landing-page-padding'], '0px');
    assert.equal(tokens['--landing-gap'], '0px');
    assert.equal(tokens['--brand-tile-bg'], '#fed7aa');
    assert.equal(tokens['--brand-tile-fg'], '#7c2d12');
  }
  assert.equal(TOKENS.light['--bg-panel'], '#fffcf6');
  assert.equal(TOKENS.light['--grid-dot'], 'rgba(110,80,40,0.16)');
});


// docs/ui-standard.md, "Scale" and "Pages outside the board"
const STANDARD_SCALE = Object.freeze({
  '--type-caption': '12px', '--type-label': '13px', '--type-body': '14px', '--type-title': '16px',
  '--type-heading': '20px', '--type-page': '28px', '--type-display': '40px',
  '--weight-regular': '400', '--weight-medium': '500', '--weight-strong': '600',
  '--radius-sm': '6px', '--radius-md': '8px', '--radius-lg': '12px', '--radius-xl': '16px',
  '--line-width': '1px', '--field-line-width': '1.5px',
  '--control-small': '28px', '--control-height': '36px', '--control-touch': '44px',
  '--page-max-width': '1200px', '--page-header-height': '64px', '--page-logo-size': '32px', '--page-reading-width': '800px',
});

test('both themes carry the sizes of the UI standard', () => {
  for (const [mode, tokens] of Object.entries(TOKENS)) {
    for (const [name, value] of Object.entries(STANDARD_SCALE)) assert.equal(tokens[name], value, `${mode} ${name}`);
  }
});

test('the two shadows are soft: no hard bottom edge in either theme', () => {
  for (const tokens of Object.values(TOKENS)) {
    for (const name of ['--shadow-pop', '--shadow-modal']) {
      const layers = tokens[name].split(/,(?![^(]*\))/).map((layer) => layer.trim());
      for (const layer of layers) assert.doesNotMatch(layer, /^0 \d+px 0 /, `${name}: ${layer} has no blur`);
    }
  }
});

test('popup and floating toolbar frame tokens remain transparent in both themes', () => {
  for (const tokens of Object.values(TOKENS)) {
    assert.equal(tokens['--tool-frame-bg'], 'transparent');
    assert.equal(tokens['--tool-frame-border'], 'transparent');
    assert.equal(tokens['--tool-frame-shadow'], 'none');
  }
});

test('navbar and left tool rail use subtle translucent section shells in both themes', () => {
  for (const [file, selector] of [['../chrome/topbar.css', '.rb-topbar'], ['../chrome/tool-dock.css', '.rb-tool-dock__body']]) {
    const rule = cssDeclarations(selector, file);
    assert.equal(rule.background, 'var(--tool-section-bg)');
    assert.ok(rule.border.endsWith('var(--tool-section-border)'));
    assert.equal(rule['backdrop-filter'], undefined, 'Fixed menus must stay anchored to the viewport');
    assert.equal(rule['-webkit-backdrop-filter'], undefined);
  }
  for (const tokens of Object.values(TOKENS)) {
    assert.equal(tokens['--tool-section-bg'], 'color-mix(in srgb, var(--bg-panel-2) 68%, transparent)');
    assert.equal(tokens['--tool-section-border'], 'color-mix(in srgb, var(--border) 80%, transparent)');
  }
});

test('zone header tools retain proportional world sizing without screen enlargement', () => {
  assert.equal(ZONE_HEADER_SIZE_TOKENS['--rb-zone-tool-button-size'], 'var(--zone-icon-button-size)');
  assert.equal(ZONE_HEADER_SIZE_TOKENS['--rb-zone-tool-glyph-size'], 'var(--zone-icon-size)');
});
