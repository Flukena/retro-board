import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filesUnder } from '../../../scripts/project-files.mjs';
import { cssRules, declaredValue } from '../../test-support/css-rules.js';
import { TOKENS } from './theme.js';

const KEYWORD_WEIGHTS = { normal: '400', bold: '700' };
const FONT_FAMILY_TOKEN_PATTERN = /var\((--font-[\w-]+)\)/;
const GOOGLE_FONTS_HREF_PATTERN = /href="(https:\/\/fonts\.googleapis\.com\/css2\?[^"]+)"/;

const readRepoFile = (file) => readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8');

function loadedWeightsByFamily() {
  const href = readRepoFile('index.html').match(GOOGLE_FONTS_HREF_PATTERN)[1].replaceAll('&amp;', '&');
  const families = new URL(href).searchParams.getAll('family');
  return Object.fromEntries(families.map((spec) => {
    const [name, axes = ''] = spec.split(':');
    return [name, new Set(axes.replace('wght@', '').split(';'))];
  }));
}

function resolveToken(value) {
  const token = value.match(/^var\((--[\w-]+)\)$/)?.[1];
  return token ? resolveToken(TOKENS.light[token]) : value;
}

function familyAndWeight(rule) {
  const shorthand = declaredValue(rule, 'font')?.match(/^(\d{3}|bold|normal)\s.*(var\(--font-[\w-]+\))/);
  const familyValue = shorthand?.[2] ?? declaredValue(rule, 'font-family');
  const weightValue = shorthand?.[1] ?? declaredValue(rule, 'font-weight');
  const familyToken = familyValue?.match(FONT_FAMILY_TOKEN_PATTERN)?.[1];
  if (!familyToken || !weightValue) return null;
  const family = TOKENS.light[familyToken].split(',')[0].replaceAll('"', '').trim();
  const weight = resolveToken(weightValue);
  return { family, weight: KEYWORD_WEIGHTS[weight] ?? weight };
}

test('every font weight the CSS asks for is a real loaded face, so Thai headings are never faux-bold', () => {
  const loaded = loadedWeightsByFamily();
  const missing = [];
  for (const file of filesUnder('src').filter((name) => name.endsWith('.css'))) {
    for (const rule of cssRules(readRepoFile(file))) {
      const face = familyAndWeight(rule);
      if (face && loaded[face.family] && !loaded[face.family].has(face.weight)) {
        missing.push(`${file} ${rule.selector}: ${face.family} ${face.weight}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test('no landing text is tracked: Thai has no tracked forms, and spacing would split its vowels and tone marks', () => {
  const tracked = cssRules(readRepoFile('src/client/app/landing.css'))
    .filter((rule) => (declaredValue(rule, 'letter-spacing') ?? 'normal') !== 'normal');
  assert.deepEqual(tracked.map(({ selector }) => selector), []);
});
