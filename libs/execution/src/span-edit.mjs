import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues } from '../../kernel/src/sop.mjs';

const word = /[\p{L}\p{M}\p{N}\p{Pc}]/u;
const lineBreak = /[\r\n\u2028\u2029]/u;
const sourceLimit = 50000;
const maxRules = 128;
const maxPhrase = 512;
const outputLimit = 100000;

// These recognizers mark address-shaped spans. They never resolve an address.
const protectedPatterns = new Map([
  ['email', /(?<![\p{L}\p{N}._%+\-])[a-z0-9_][a-z0-9.!#$%&'*+/=?^_`{|}~\-]{0,63}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+(?![\p{L}\p{N}-])/giu],
  ['url', /(?<![\p{L}\p{N}._+\-])(?:[a-z][a-z0-9+.-]{0,31}:\/\/|www\.)[a-z0-9]/giu],
]);
const urlStop = /[\s<>\[\]{}"“”‘«»„`]/u;
const urlTrailing = /[.,!?;:]/u;

function urlEnd(text, start) {
  let depth = 0;
  let end = start;
  for (let index = start; index < text.length; index++) {
    const char = text[index];
    if (urlStop.test(char) || ((char === "'" || char === '’') && !/[a-z0-9/%]/iu.test(text[index + 1] ?? ''))) break;
    if (char === '(') depth++;
    if (char === ')') {
      if (depth === 0) break;
      depth--;
    }
    if (!urlTrailing.test(char)) end = index + 1;
  }
  return end;
}

function protectedAddresses(text, classes) {
  const mask = new Uint8Array(text.length);
  for (const kind of classes) {
    const pattern = new RegExp(protectedPatterns.get(kind));
    for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
      if (kind === 'url') pattern.lastIndex = urlEnd(text, pattern.lastIndex);
      mask.fill(1, match.index, pattern.lastIndex);
    }
  }
  return mask;
}

function oneCharacter(value) {
  return typeof value === 'string' && [...value].length === 1 && !/[\p{L}\p{M}\p{N}\s]/u.test(value);
}

function boundedPolicy(wire) {
  const boundary = attrFirst(wire, 'boundary');
  const quotes = attrFirst(wire, 'quotes');
  const maxChars = Number(attrFirst(wire, 'max_chars'));
  const maxCandidates = Number(attrFirst(wire, 'max_candidates'));
  const joiners = new Set(attrValues(wire, 'word_joiner'));
  const open = attrValues(wire, 'quote_open');
  const close = attrValues(wire, 'quote_close');
  const escape = attrFirst(wire, 'escape');
  const protectedClasses = new Set(attrValues(wire, 'protect'));
  const casing = attrFirst(wire, 'case', 'exact');
  const pairs = attrValues(wire, 'equivalent');
  const equivalent = new Map();
  const normalized = new Set();
  if (pairs.length > 16) return null;
  for (const pair of pairs) {
    if (!/^[^\s\uD800-\uDFFF]{2}$/.test(pair) || pair[0] === pair[1]
        || [...pair].some((char) => normalized.has(char))) return null;
    equivalent.set(pair[0], pair[1]);
    normalized.add(pair[0]);
    normalized.add(pair[1]);
  }
  if (!['word', 'literal'].includes(boundary) || !['opaque', 'literal'].includes(quotes)
      || !['exact', 'initial'].includes(casing)
      || !Number.isSafeInteger(maxChars) || maxChars < 1 || maxChars > sourceLimit
      || !Number.isSafeInteger(maxCandidates) || maxCandidates < 1 || maxCandidates > 512
      || joiners.size > 16 || [...joiners].some((value) => !oneCharacter(value))
      || open.length !== close.length || open.length > 16 || new Set(open).size !== open.length
      || ![...open, ...close].every(oneCharacter)
      || (quotes === 'opaque' ? !open.length : open.length > 0 || escape !== undefined)
      || (escape !== undefined && !oneCharacter(escape))
      || [...protectedClasses].some((kind) => !protectedPatterns.has(kind))) return null;
  return { boundary, casing, equivalent, maxChars, maxCandidates, joiners, quotePairs: new Map(open.map((key, index) => [key, close[index]])),
    closers: new Set(close), escape, protectedClasses };
}

function tokens(text, policy) {
  const chars = [...text];
  const addresses = policy.protectedClasses.size ? protectedAddresses(text, policy.protectedClasses) : null;
  const boundaries = new Uint8Array(text.length + 1);
  const protectedUnits = new Uint32Array(text.length + 1);
  let previousWord = false;
  const closing = [];
  let escaped = false;
  let position = 0;
  for (const [index, char] of chars.entries()) {
    const trailingJoin = policy.joiners.has(char) && word.test(chars[index - 1] ?? '');
    const innerJoin = trailingJoin && word.test(chars[index + 1] ?? '');
    const isWord = word.test(char) || trailingJoin;
    if (!previousWord || !isWord) boundaries[position] = 1;
    previousWord = isWord;

    const address = addresses?.[position] === 1;
    let opaque = address || closing.length > 0;
    if (!address && !escaped && !innerJoin && char === closing.at(-1)) {
      closing.pop();
    } else if (!address && !escaped && !trailingJoin) {
      if (policy.quotePairs.has(char)) {
        closing.push(policy.quotePairs.get(char));
        opaque = true;
      } else if (policy.closers.has(char)) {
        return null;
      }
    }
    escaped = !address && !escaped && char === policy.escape;
    for (let index = 0; index < char.length; index++) {
      protectedUnits[position + 1] = protectedUnits[position] + Number(opaque);
      position += 1;
    }
  }
  boundaries[text.length] = 1;
  return closing.length ? null : { boundaries, protectedUnits };
}

function readInvocation(inputs, node) {
  const byId = new Map(inputs.map((wire) => [wire.id, wire]));
  const plan = attrFirst(node, 'plan');
  const passage = attrFirst(node, 'passage');
  const policy = attrFirst(node, 'policy');
  const rules = attrValues(node, 'rule');
  const step = byId.get(plan);
  const source = byId.get(passage);
  const config = byId.get(policy);
  const text = attrFirst(source, 'text');
  const context = { plan, passage, policy, rules, byId, text };
  const stepRules = attrValues(step, 'rule');
  const orderedRules = rules.toSorted();
  if (byId.size !== inputs.length || step?.type !== 'plan.edit_step' || source?.type !== 'turn.passage'
      || attrFirst(step, 'passage') !== passage || attrFirst(step, 'policy') !== policy
      || config?.type !== 'tool.edit_policy' || typeof text !== 'string'
      || !rules.length || new Set(rules).size !== rules.length || rules.length !== stepRules.length
      || !stepRules.toSorted().every((rule, index) => rule === orderedRules[index])) return context;
  const parsed = boundedPolicy(config);
  if (!parsed) return context;
  return { ...context, config: parsed };
}

function canonical(text, equivalences) {
  if (!equivalences.size) return text;
  return [...text].map((character) => equivalences.get(character) ?? character).join('');
}

function variants(original, replacement, { casing, equivalent }) {
  const needle = canonical(original, equivalent);
  const variants = [[needle, replacement]];
  if (casing !== 'initial' || !/^\p{Ll}/u.test(original)) return variants;
  const [initial] = original;
  if (!/\p{Ll}/u.test(original.slice(initial.length))) return variants;
  const [replacementInitial = ''] = replacement;
  const initialUpper = initial.toUpperCase();
  const replacementUpper = replacementInitial.toUpperCase();
  if (initialUpper !== initial && initialUpper.length === initial.length
      && replacementUpper.length === replacementInitial.length) {
    const capitalized = canonical(initialUpper + original.slice(initial.length), equivalent);
    if (capitalized !== needle) {
      variants.push([capitalized, replacementUpper + replacement.slice(replacementInitial.length)]);
    }
  }
  return variants;
}

function sentenceStarts(text) {
  const segments = new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text);
  return new Set([...segments].map(({ segment, index }) => index + segment.length - segment.trimStart().length));
}

function evaluate({ text, config, rules, byId }) {
  if (!config) return { status: 'invalid' };
  if (text.length > config.maxChars || rules.length > maxRules) return { status: 'limit' };
  if (!text.isWellFormed()) return { status: 'invalid' };
  const surface = tokens(text, config);
  if (!surface) return { status: 'invalid' };

  const comparable = canonical(text, config.equivalent);
  let candidates = 0;
  let starts;
  const selected = new Map();
  for (const id of [...rules].sort()) {
    const rule = byId.get(id);
    const original = attrFirst(rule, 'from');
    const replacement = attrFirst(rule, 'to');
    const position = attrFirst(rule, 'position');
    if (position !== undefined && position !== 'sentence_start') return { status: 'invalid' };
    if (position === 'sentence_start') starts ??= sentenceStarts(text);
    if (rule?.type !== 'tool.edit_rule' || !original || typeof replacement !== 'string'
        || original === replacement || !original.isWellFormed() || !replacement.isWellFormed()
        || lineBreak.test(original) || lineBreak.test(replacement)) return { status: 'invalid' };
    if (original.length > maxPhrase || replacement.length > maxPhrase) return { status: 'limit' };
    for (const [needle, target] of variants(original, replacement, config)) {
      for (let start = comparable.indexOf(needle); start >= 0; start = comparable.indexOf(needle, start + 1)) {
        const end = start + needle.length;
        if (config.boundary === 'word' && (!surface.boundaries[start] || !surface.boundaries[end])) continue;
        if (position === 'sentence_start' && !starts.has(start)) continue;
        if (surface.protectedUnits[start] !== surface.protectedUnits[end]) continue;
        const matched = text.slice(start, end);
        candidates += 1;
        if (candidates > config.maxCandidates) return { status: 'limit' };
        const key = JSON.stringify([start, end, target]);
        if (!selected.has(key)) selected.set(key, { start, end, original: matched, replacement: target, rule: id });
      }
    }
  }

  const edits = [...selected.values()].sort((left, right) => left.start - right.start || left.end - right.end);
  let cursor = 0;
  let length = text.length;
  for (const { start, end, replacement } of edits) {
    if (start < cursor) return { status: 'ambiguous' };
    length += replacement.length - (end - start);
    cursor = end;
  }
  if (length > outputLimit) return { status: 'limit' };
  const changes = edits.filter(({ original, replacement }) => original !== replacement);
  return changes.length ? { status: 'ready', edits: changes } : { status: 'unchanged' };
}

export function scanEdits(inputs, node) {
  const context = readInvocation(inputs, node);
  const { plan, passage, policy, rules } = context;
  const { status, edits = [] } = evaluate(context);
  const circuit = new Circuit();
  const spans = edits.map((edit, index) => circuit.makeWire(node.id + '.span.' + (index + 1), 'tool.edit_span',
    { passage, ...edit }, { passage: 'ref', rule: 'ref', original: 'string', replacement: 'string' }));
  const span = spans.map(({ id }) => id);
  const apply = circuit.makeWire(node.id + '.apply', 'tool.edit_apply', {
    plan, passage, policy, rule: rules, span, status, input: [plan, passage, policy, ...rules, ...span],
  }, { plan: 'ref', passage: 'ref', policy: 'ref', rule: 'ref', span: 'ref', input: 'ref' });
  return { add: [...spans, apply] };
}

export function applyEdits(inputs, node) {
  const context = readInvocation(inputs, node);
  const { plan, passage, text, byId } = context;
  const { status: expected, edits = [] } = evaluate(context);
  let status = attrFirst(node, 'status');
  const spans = attrValues(node, 'span');
  const coherent = spans.length === edits.length && new Set(spans).size === spans.length
    && edits.every((edit, index) => {
      const span = byId.get(spans[index]);
      return span?.type === 'tool.edit_span' && attrFirst(span, 'passage') === passage
        && Object.entries(edit).every(([key, value]) => attrFirst(span, key) === String(value));
    });
  if (status !== expected || !coherent) status = 'invalid';

  let value;
  if (status === 'ready') {
    const chunks = [];
    let cursor = 0;
    for (const { start, end, replacement } of edits) {
      chunks.push(text.slice(cursor, start), replacement);
      cursor = end;
    }
    value = chunks.concat(text.slice(cursor)).join('');
    status = 'changed';
  } else if (status === 'unchanged') {
    value = text;
  }
  return { add: [new Circuit().makeWire(node.id + '.result', 'tool.edit_result', {
    plan, passage, status, span: status === 'changed' ? spans : [], text: value,
  }, { plan: 'ref', passage: 'ref', span: 'ref', text: 'string' })] };
}
