// Independent, output-only measurements. Counts can be saved without retaining the literals.
const limit = 50000;
const tokenPatterns = {
  email: /(?<![A-Z0-9.!#$%&'*+/=?^_`{|}~-])[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+/giu,
  url: /https?:\/\/[^\s<>"`]+/giu,
  number: /[+−-]?(?:[$€£¥])?\p{Nd}+(?:[.,:/-]\p{Nd}+)*(?:%|‰)?/gu,
  placeholder: /\{\{\s*[\w.-]+\s*\}\}|\$\{[\w.-]+\}/gu,
  inlineCode: /(?<!`)`(?!`)[^`\r\n]+`(?!`)/gu,
};

function literals(text, kind) {
  return [...text.matchAll(tokenPatterns[kind])].map(([value]) => {
    if (kind !== 'url') return value;
    let url = value.replace(/[.,;:!?]+$/u, '');
    // Markdown and prose may wrap an address, including one with balanced parentheses.
    const unmatched = (url.match(/\)/gu)?.length ?? 0) - (url.match(/\(/gu)?.length ?? 0);
    if (unmatched > 0) url = url.replace(/\)+$/u, (end) => end.slice(Math.min(unmatched, end.length)));
    return url;
  });
}

export function preservationIndicators(source, delivered) {
  if (typeof source !== 'string' || source.length > limit || typeof delivered !== 'string' || delivered.length > limit) return null;
  const result = {};
  for (const kind of Object.keys(tokenPatterns)) {
    const original = literals(source, kind);
    const output = literals(delivered, kind);
    if (!original.length && !output.length) continue;
    const remaining = new Map();
    for (const value of original) remaining.set(value, (remaining.get(value) ?? 0) + 1);
    let extra = 0;
    for (const value of output) {
      const count = remaining.get(value) ?? 0;
      if (count) remaining.set(value, count - 1);
      else extra++;
    }
    result[kind] = { source: original.length, output: output.length, missing: original.length - (output.length - extra), extra };
  }
  return result;
}

const target = '(?:this(?: (?:text|email|message|passage|note|paragraph|letter))?|the following(?: (?:text|email|message|passage|note|paragraph|letter))?)';
const manner = '(?:more )?(?:formal(?:ly)?|professional(?:ly)?|concise(?:ly)?)';
const style = '(?:in (?:a )?(?:more )?(?:formal|professional|concise) (?:style|tone|register)|' + manner + ')';
const request = new RegExp('^(?:please[ ,]+)?(?:(?:can|could|would) you (?:please )?)?(?:'
  + '(?:rewrite|rephrase|revise|edit|polish) ' + target + ' ' + style
  + '|make ' + target + ' (?:sound )?' + manner
  + '|expand (?:all )?(?:the )?contractions(?: in ' + target + ')?)'
  + '(?:[, ]+and (?:keep|preserve) (?:all |the )?(?<literal>numbers|urls|email addresses|placeholders|inline code) (?:exactly|unchanged|verbatim))?[?!.]?$', 'iu');

const classes = { numbers: 'number', urls: 'url', 'email addresses': 'email', placeholders: 'placeholder', 'inline code': 'inlineCode' };
const undelivered = new Set(['unsupported', 'missing', 'unavailable', 'edit_unchanged', 'edit_ambiguous', 'edit_invalid', 'edit_limit']);

export function editPreservationChecks(user, reply, outcome) {
  if (typeof user !== 'string' || user.length > limit) return null;
  const boundary = /:[ \t]|:\r?\n|\r?\n/u.exec(user);
  if (!boundary || boundary.index > 256) return null;
  const header = request.exec(user.slice(0, boundary.index).trim());
  const source = user.slice(boundary.index + boundary[0].length);
  if (!header || !source.trim()) return null;
  const details = undelivered.has(outcome) ? null : preservationIndicators(source, reply);
  const required = classes[header.groups.literal?.toLowerCase()];
  const observed = details?.[required];
  const ok = required && observed?.source > 0 ? observed.missing === 0 && observed.extra === 0 : null;
  return [{ name: 'edit_literal_preservation', ok, info: { required: required ?? null, literals: details } }];
}
