import { wordsOf } from '../../../../soplang-nlu/lib/syntax.mjs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { readVal } from '../../kernel/src/sop.mjs';

const maxText = 16000;
const maxRegions = 64;
const maxAtoms = 512;
const maxDepth = 16;
const ownerTypes = new Set(['syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination']);
const fieldName = /^[a-z][a-z0-9_]{0,63}$/u;
const wordCharacter = /^[\p{L}\p{M}\p{N}_]$/u;
const delimiterCharacter = /^[\p{P}\p{S}]$/u;
const whitespace = /^\s$/u;

function slots(wire, key, kind) {
  const raw = wire?.attrs?.[key] ?? [];
  if (!Array.isArray(raw)) return null;
  try {
    const values = raw.map(readVal);
    return values.every(value => value.kind === kind) ? values.map(value => value.v) : null;
  } catch {
    return null;
  }
}

function one(wire, key, kind) {
  const values = slots(wire, key, kind);
  return values?.length === 1 ? values[0] : undefined;
}

function integer(wire, key) {
  const raw = one(wire, key, 'atom');
  const number = /^\d+$/u.test(raw ?? '') ? Number(raw) : NaN;
  return Number.isSafeInteger(number) ? number : NaN;
}

function unique(values) {
  return new Set(values).size === values.length;
}

function delimiterPolicy(wire) {
  if (wire?.type !== 'source.delimiter_policy' || one(wire, 'whitespace', 'atom') !== 'ecmascript') return null;
  const opens = slots(wire, 'open', 'string');
  const closes = slots(wire, 'close', 'string');
  const rejected = slots(wire, 'reject', 'string');
  const connectors = slots(wire, 'in_word', 'string');
  const escapes = slots(wire, 'escape', 'string');
  const depth = integer(wire, 'max_depth');
  if (!opens?.length || opens.length !== closes?.length || !rejected || !connectors || !escapes
      || escapes.length > 1 || !(depth >= 1 && depth <= maxDepth)
      || ![opens, closes, rejected, connectors].every(unique)
      || ![...opens, ...closes, ...rejected, ...connectors, ...escapes].every(char => delimiterCharacter.test(char))) {
    return null;
  }
  const pairs = new Map(opens.map((open, index) => [open, closes[index]]));
  if (closes.some((close, index) => pairs.has(close) && close !== opens[index])) return null;
  const delimiters = new Set([...opens, ...closes]);
  const marks = new Set([...delimiters, ...rejected]);
  if (rejected.some(char => delimiters.has(char)) || connectors.some(char => !marks.has(char))
      || marks.has(escapes[0])) return null;
  return {
    pairs,
    closes: new Set(closes),
    rejected: new Set(rejected),
    connectors: new Set(connectors),
    delimiters, marks, depth, escape: escapes[0],
  };
}

function characterAt(text, index) {
  const code = text.codePointAt(index);
  return code === undefined ? '' : String.fromCodePoint(code);
}

function connectsWord(text, start, char, connectors) {
  if (!connectors.has(char)) return false;
  const previousStart = text.codePointAt(start - 2) > 0xffff ? start - 2 : start - 1;
  return wordCharacter.test(characterAt(text, previousStart))
    && wordCharacter.test(characterAt(text, start + char.length));
}

function failure(status, reason) {
  return { status, reason };
}

function literalRegions(text, policy) {
  const stack = [];
  const regions = [];
  for (let start = 0; start < text.length;) {
    const char = characterAt(text, start);
    const end = start + char.length;
    const active = stack.at(-1);
    if (active && char === policy.escape) {
      const next = characterAt(text, end);
      if (next === policy.escape || policy.delimiters.has(next)) {
        start = end + next.length;
        continue;
      }
    }
    if (connectsWord(text, start, char, policy.connectors)) {
      start = end;
      continue;
    }
    if (active?.close === char) {
      stack.pop();
      // Nested delimiters remain part of the outer region's original text.
      if (!stack.length) {
        regions.push({ container_start: active.start, start: active.end, end: start, container_end: end });
      }
    } else if (policy.pairs.has(char) && !stack.some(part => part.close === char)) {
      if (stack.length === policy.depth) return failure('limit', 'nesting');
      if (regions.length === maxRegions) return failure('limit', 'regions');
      stack.push({ close: policy.pairs.get(char), start, end });
    } else if (policy.closes.has(char)) {
      return failure('invalid', 'mismatched_delimiter');
    } else if (!active && policy.rejected.has(char)) {
      return failure('invalid', 'unsupported_delimiter');
    }
    start = end;
  }
  if (stack.length) return failure('invalid', 'unclosed_delimiter');
  return { status: regions.length ? 'verified' : 'plain', regions };
}

function outsideTape(text, regions, policy) {
  const items = [];
  let previousEnd = 0;
  let atoms = 0;
  const add = (item) => {
    items.push({ ...item, gap: text.slice(previousEnd, item.start) });
    previousEnd = item.end;
  };
  function outside(start, end) {
    while (start < end) {
      const char = characterAt(text, start);
      if (whitespace.test(char)) {
        start += char.length;
        continue;
      }
      if (++atoms > maxAtoms) return false;
      let next = start + char.length;
      const isWord = wordCharacter.test(char);
      if (isWord) {
        while (next < end) {
          const adjacent = characterAt(text, next);
          if (!wordCharacter.test(adjacent) && !connectsWord(text, next, adjacent, policy.connectors)) break;
          next += adjacent.length;
        }
      }
      add({ kind: isWord ? 'word' : 'punct', start, end: next, text: text.slice(start, next) });
      start = next;
    }
    return true;
  }
  for (const [index, region] of regions.entries()) {
    if (!outside(previousEnd, region.container_start)) return failure('limit', 'outside_atoms');
    add({ kind: 'literal', start: region.container_start, end: region.container_end, region: index });
  }
  if (!outside(previousEnd, text.length)) return failure('limit', 'outside_atoms');
  return { items, trailing_gap: text.slice(previousEnd) };
}

function occurrenceBounds(span, values, turn, text, tokens) {
  if (one(span, 'turn', 'ref') !== turn || !values) return null;
  const ordinal = integer(span, 'occurrence');
  const value = ordinal > 0 ? values[ordinal - 1] : undefined;
  const first = integer(span, 'first');
  const last = integer(span, 'last');
  const start = integer(span, 'start');
  const end = integer(span, 'end');
  const bytes = one(span, 'text', 'string');
  if (value === undefined || !tokens[first] || !tokens[last] || last < first
      || tokens[first].start !== start || tokens[last].end !== end || text.slice(start, end) !== bytes
      || (span.attrs.last_start?.length && integer(span, 'last_start') !== tokens[last].start)
      || (span.attrs.penultimate_end?.length
        && (first === last || integer(span, 'penultimate_end') !== tokens[last - 1].end))) return null;
  if (value === bytes) return { start, end };

  // The reader aligns words. Exact edge punctuation still belongs to the
  // field and can make an otherwise outside word cross a delimiter.
  const words = wordsOf(value);
  if (words.length !== last - first + 1 || words.some((word, index) => word.text !== tokens[first + index].text)) {
    return null;
  }
  const prefix = value.slice(0, words[0].start);
  const suffix = value.slice(words.at(-1).end);
  const fieldStart = start - prefix.length;
  const fieldEnd = end + suffix.length;
  const prefixMatches = fieldStart >= 0 && text.slice(fieldStart, start) === prefix;
  const suffixMatches = fieldEnd <= text.length && text.slice(end, fieldEnd) === suffix;
  if ((!prefixMatches && prefix.trim()) || (!suffixMatches && suffix.trim())) return null;
  return { start: prefixMatches ? fieldStart : start, end: suffixMatches ? fieldEnd : end };
}

function occurrenceScope(bounds, regions) {
  if (!bounds) return { scope: 'unverified' };
  const index = regions.findIndex(region => bounds.start < region.container_end && region.container_start < bounds.end);
  if (index < 0) return { scope: 'outside' };
  const region = regions[index];
  return bounds.start >= region.start && bounds.end <= region.end
    ? { scope: 'literal', region: index } : { scope: 'crossing' };
}

function inputInventory(inputs, query, byId, turn, policy, passage) {
  const declared = slots(query, 'input', 'ref');
  return query.type === 'tool.scan_source' && byId.size === inputs.length
    && declared?.length === inputs.length && inputs.every((wire, index) => wire.id === declared[index]
      && (wire === turn || wire === policy || wire === passage || wire.type === 'turn.lexical_span' || ownerTypes.has(wire.type)));
}

function scan(inputs, query, byId, turn, policyWire, inputText) {
  const passageId = one(query, 'passage', 'ref');
  const passage = byId.get(passageId);
  if (turn?.type !== 'turn.input' || inputText === undefined || policyWire?.type !== 'source.delimiter_policy'
      || (query.attrs.passage?.length && (passage?.type !== 'turn.passage' || one(passage, 'turn', 'ref') !== turn.id))
      || !inputInventory(inputs, query, byId, turn, policyWire, passage)) return failure('invalid', 'inventory');
  if (passage) return failure('excluded', 'supplied_passage');
  if (inputText.length > maxText) return failure('limit', 'text');
  const spans = inputs.filter(wire => wire.type === 'turn.lexical_span');
  const owners = inputs.length - spans.length - 2;
  if (spans.length > maxAtoms || owners > maxAtoms) return failure('limit', 'input_inventory');
  const policy = delimiterPolicy(policyWire);
  if (!policy) return failure('invalid', 'policy');
  if (![...policy.marks].some(mark => inputText.includes(mark))) return { status: 'plain' };

  const physical = literalRegions(inputText, policy);
  if (physical.status !== 'verified') return physical;
  const tape = outsideTape(inputText, physical.regions, policy);
  if (tape.status) return tape;
  const tokens = spans.length ? wordsOf(inputText) : [];
  const occurrences = spans.map((span) => {
    const owner = byId.get(one(span, 'source', 'ref'));
    const field = one(span, 'field', 'atom');
    const fieldValues = ownerTypes.has(owner?.type) && fieldName.test(field ?? '') ? slots(owner, field, 'string') : null;
    const bounds = occurrenceBounds(span, fieldValues, turn.id, inputText, tokens);
    return { span, fieldValues, ...occurrenceScope(bounds, physical.regions) };
  });
  return { ...physical, ...tape, occurrences };
}

export function scanSource(inputs, query) {
  const circuit = new Circuit();
  const byId = new Map(inputs.map(wire => [wire.id, wire]));
  const context = { query: query.id, turn: one(query, 'turn', 'ref'), policy: one(query, 'policy', 'ref') };
  const kinds = { query: 'ref', turn: 'ref', policy: 'ref', result: 'ref', text: 'string' };
  const turn = byId.get(context.turn);
  const inputText = one(turn, 'text', 'string');
  const result = query.id + '.result';
  const scanResult = scan(inputs, query, byId, turn, byId.get(context.policy), inputText);
  const { status, reason, trailing_gap, regions = [], items = [], occurrences = [] } = scanResult;
  const regionWires = regions.map((region, index) => circuit.makeWire(query.id + '.region.' + index, 'source.literal_region', {
    ...context, result, index, ...region, text: inputText.slice(region.start, region.end),
  }, kinds));
  const itemWires = items.map(({ region, ...item }, index) => circuit.makeWire(query.id + '.item.' + index, 'source.item', {
    query: query.id, turn: context.turn, result, index, ...item, region: regionWires[region]?.id,
  }, { ...kinds, region: 'ref', gap: 'string' }));
  const occurrenceWires = occurrences.map(({ span, fieldValues, scope, region }, index) => {
    const proof = circuit.makeWire(query.id + '.occurrence.' + index, 'source.occurrence', {
      query: query.id, result, origin: span.id, owner_value: fieldValues, scope, region: regionWires[region]?.id,
    }, { ...kinds, origin: 'ref', owner_value: 'string', region: 'ref' });
    proof.attrs = {
      ...Object.fromEntries(Object.entries(span.attrs).map(([key, values]) => [key, [...values]])),
      ...proof.attrs,
    };
    return proof;
  });
  return { add: [circuit.makeWire(result, 'source.scan_result', {
    ...context, input_text: inputText ?? '', status, reason, trailing_gap,
    region: regionWires.map(wire => wire.id), item: itemWires.map(wire => wire.id),
    occurrence: occurrenceWires.map(wire => wire.id),
  }, { ...kinds, input_text: 'string', trailing_gap: 'string', region: 'ref', item: 'ref', occurrence: 'ref' }),
  ...regionWires, ...itemWires, ...occurrenceWires] };
}
