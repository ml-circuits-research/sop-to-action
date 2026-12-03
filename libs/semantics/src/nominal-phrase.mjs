import { wordsOf } from '../../../../soplang-nlu/lib/syntax.mjs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues } from '../../kernel/src/sop.mjs';

function addToIndex(index, key, value) {
  if (!index.has(key)) index.set(key, []);
  index.get(key).push(value);
}

function bySource(spans, text, words) {
  const sources = new Map();
  const occupied = new Set();
  for (const wire of spans) {
    const first = Number(attrFirst(wire, 'first'));
    const last = Number(attrFirst(wire, 'last'));
    const start = Number(attrFirst(wire, 'start'));
    const end = Number(attrFirst(wire, 'end'));
    if (!Number.isInteger(first) || !Number.isInteger(last) || last < first
      || !words[first] || !words[last] || words[first].start !== start || words[last].end !== end
      || text.slice(start, end) !== attrFirst(wire, 'text')) return null;
    for (let i = first; i <= last; i++) {
      if (occupied.has(i)) return null;
      occupied.add(i);
    }
    addToIndex(sources, attrFirst(wire, 'source'), {
      id: wire.id, first, last, text: attrFirst(wire, 'text'), field: attrFirst(wire, 'field'), occurrence: Number(attrFirst(wire, 'occurrence')),
    });
  }
  return occupied.size === words.length ? sources : null;
}

function alignedParts(wire, fields, spans, badGaps) {
  if (!spans?.length) return null;
  const expected = new Map(fields.flatMap(field =>
    attrValues(wire, field).map((text, i) => [field + ':' + (i + 1), text])));
  if (expected.size !== spans.length) return null;

  const parts = [...spans].sort((a, b) => a.first - b.first);
  for (const [i, { first, field, occurrence, text }] of parts.entries()) {
    const port = field + ':' + occurrence;
    const value = expected.get(port);
    if (!expected.delete(port) || (i && parts[i - 1].last + 1 !== first)) return null;
    if (value !== text) {
      const expectedWords = wordsOf(value);
      const actualWords = wordsOf(text);
      if (expectedWords.length !== actualWords.length
        || expectedWords.some((word, index) => word.text !== actualWords[index].text)) return null;
    }
  }
  const { first } = parts[0];
  const { last } = parts.at(-1);
  return badGaps[first] === badGaps[last] ? { first, last, parts } : null;
}

function findConstituents(nominals, clauses, relations, spans, badGaps, markers) {
  const owners = new Map();
  const outgoing = new Map();
  for (const clause of clauses) {
    for (const role of ['subject', 'complement']) {
      for (const target of attrValues(clause, role)) addToIndex(owners, target, { governor: clause, role });
    }
  }
  for (const relation of relations) {
    addToIndex(owners, attrFirst(relation, 'to'), { governor: relation, role: 'relation_target' });
    addToIndex(outgoing, attrFirst(relation, 'from'), relation);
  }

  const cache = new Map();
  function constituent(root) {
    if (cache.has(root)) return cache.get(root);
    // An in-progress entry also blocks structural cycles.
    cache.set(root, null);
    const nominal = nominals.get(root);
    const incoming = owners.get(root);
    if (!nominal || incoming?.length !== 1) return null;
    const attachment = attrFirst(incoming[0].governor, 'attachment');
    if (attachment && attachment !== 'ambiguous') return null;
    const base = alignedParts(nominal, ['head', 'dependent'], spans.get(root), badGaps);
    if (!base) return null;
    const children = [];
    for (const relation of outgoing.get(root) ?? []) {
      const marker = attrValues(relation, 'marker');
      if (marker.length !== 1 || !markers.has(marker[0].toLowerCase())
        || attrFirst(relation, 'attachment') || attrValues(relation, 'negation').length) return null;
      const link = alignedParts(relation, ['marker'], spans.get(relation.id), badGaps);
      const child = constituent(attrFirst(relation, 'to'));
      if (!link || !child || link.last + 1 !== child.first) return null;
      children.push({ relation: relation.id, link, child });
    }
    children.sort((a, b) => a.link.first - b.link.first);
    let last = base.last;
    for (const { link, child } of children) {
      if (last + 1 !== link.first) return null;
      last = child.last;
    }
    if (badGaps[base.first] !== badGaps[last]) return null;
    const result = { root, owner: incoming[0], tentative: attachment === 'ambiguous', base, first: base.first, last, children };
    cache.set(root, result);
    return result;
  }
  return [...nominals.keys()].map(constituent).filter(Boolean);
}

function collectEvidence(constituent, nominal, relation, span) {
  nominal.push(constituent.root);
  for (const part of constituent.base.parts) span.push(part.id);
  for (const { relation: id, link, child } of constituent.children) {
    relation.push(id);
    for (const part of link.parts) span.push(part.id);
    collectEvidence(child, nominal, relation, span);
  }
}

export function assembleNominalPhrases(inputs, query) {
  const turns = inputs.filter(wire => wire.type === 'turn.input');
  const [turn] = turns;
  if (turns.length !== 1 || turn.id !== attrFirst(query, 'turn')) return {};
  const policy = inputs.find(wire => wire.id === attrFirst(query, 'policy'));
  const lexical = inputs.filter(wire => wire.type === 'turn.lexical_span');
  const anchors = lexical.filter(wire => attrFirst(wire, 'first') === '0');
  if (policy?.type !== 'sem.nominal_phrase_policy' || anchors.length !== 1
      || anchors[0].id !== attrFirst(query, 'anchor')
      || !lexical.every(wire => attrFirst(wire, 'turn') === turn.id)) return {};
  const text = attrFirst(turn, 'text');
  const passages = inputs.filter(wire => wire.type === 'turn.passage');
  if (passages.length > 1 || (passages.length && attrFirst(passages[0], 'turn') !== turn.id)) return {};
  const directiveEnd = passages.length ? Number(attrFirst(passages[0], 'directive_end')) : text.length;
  if (!Number.isSafeInteger(directiveEnd) || directiveEnd > text.length) return {};
  const words = wordsOf(text.slice(0, directiveEnd));
  const spans = bySource(lexical, text, words);
  if (!spans) return {};

  const gap = new RegExp(attrFirst(policy, 'gap'), 'u');
  const badGaps = [0];
  for (let i = 1; i < words.length; i++) {
    const between = text.slice(words[i - 1].end, words[i].start);
    badGaps.push(badGaps[i - 1] + Number(!gap.test(between)));
  }
  const nominals = new Map(inputs.filter(wire => wire.type === 'syntax.nominal').map(wire => [wire.id, wire]));
  const clauses = inputs.filter(wire => wire.type === 'syntax.clause');
  const relations = inputs.filter(wire => wire.type === 'syntax.relation');
  const markers = new Set(attrValues(policy, 'marker').map(marker => marker.toLowerCase()));
  const circuit = new Circuit();
  let phrases = 0, tentativePhrases = 0;
  const add = findConstituents(nominals, clauses, relations, spans, badGaps, markers).map((constituent) => {
    const nominal = [], relation = [], span = [];
    collectEvidence(constituent, nominal, relation, span);
    const start = words[constituent.first].start;
    const end = words[constituent.last].end;
    const [suffix, type] = constituent.tentative
      ? ['.tentative.' + ++tentativePhrases, 'sem.tentative_nominal_phrase']
      : ['.phrase.' + ++phrases, 'sem.nominal_phrase'];
    return circuit.makeWire(query.id + suffix, type, {
      turn: turn.id, root: constituent.root, governor: constituent.owner.governor.id,
      role: constituent.owner.role, policy: policy.id, nominal, relation, span, start, end, text: text.slice(start, end),
    }, { turn: 'ref', root: 'ref', governor: 'ref', policy: 'ref', nominal: 'ref', relation: 'ref', span: 'ref', text: 'string' });
  });
  return { add };
}
