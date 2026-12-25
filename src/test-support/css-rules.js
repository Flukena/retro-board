const COMMENT_PATTERN = /\/\*[\s\S]*?\*\//g;
const RULE_PATTERN = /([^{}]+)\{([^{}]*)\}/g;
const EMPTY_AT_RULE_PATTERN = /@[^{};]+\{\s*\}/g;
const OUTSIDE_PARENTHESES_SEMICOLON_PATTERN = /;(?![^(]*\))/;
const EXCERPT_LENGTH = 80;

const declarationsOf = (body) => body.split(OUTSIDE_PARENTHESES_SEMICOLON_PATTERN).filter((entry) => entry.includes(':')).map((entry) => {
  const separator = entry.indexOf(':');
  return [entry.slice(0, separator).trim(), entry.slice(separator + 1).trim()];
});

/** Rules and the at-rules around them must account for the whole sheet; a nested rule would leave its parent unread. */
function assertFlat(sheet) {
  let rest = sheet.replace(RULE_PATTERN, '');
  while (EMPTY_AT_RULE_PATTERN.test(rest)) rest = rest.replace(EMPTY_AT_RULE_PATTERN, '');
  if (rest.trim()) throw new Error(`cssRules cannot read nested rules: ${rest.trim().slice(0, EXCERPT_LENGTH)}`);
}

/** Every style rule of a sheet, those inside @media blocks included, as { selector, declarations: [[name, value], …] }. */
export function cssRules(css) {
  const sheet = css.replace(COMMENT_PATTERN, '');
  assertFlat(sheet);
  return [...sheet.matchAll(RULE_PATTERN)].map(([, selector, body]) => ({ selector: selector.trim(), declarations: declarationsOf(body) }));
}

/** The value a rule ends up with for one property: the last one written. */
export const declaredValue = ({ declarations }, property) => declarations.findLast(([name]) => name === property)?.[1];
