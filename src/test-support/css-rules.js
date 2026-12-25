const COMMENT_PATTERN = /\/\*[\s\S]*?\*\//g;
const RULE_PATTERN = /([^{}]+)\{([^{}]*)\}/g;

const declarationsOf = (body) => body.split(';').filter((entry) => entry.includes(':')).map((entry) => {
  const separator = entry.indexOf(':');
  return [entry.slice(0, separator).trim(), entry.slice(separator + 1).trim()];
});

/** Every style rule of a sheet, those inside @media blocks included, as { selector, declarations }. */
export function cssRules(css) {
  return [...css.replace(COMMENT_PATTERN, '').matchAll(RULE_PATTERN)].map(([, selector, body]) => ({
    selector: selector.trim(),
    declarations: Object.fromEntries(declarationsOf(body)),
  }));
}
