import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { validateSyntax, wordsOf } from '../../../../soplang-nlu/lib/syntax.mjs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, attrValues, formatSop, parseSop, readVal } from '../../kernel/src/sop.mjs';
import { projectCommandRoles } from './command-roles.mjs';
import { semanticGoalCircuits } from './goal-circuits.mjs';

const stageFile = (stage, name) => new URL(`../../../knowledge/stages/${stage}/${name}.sop`, import.meta.url);
const scopedFile = name => stageFile('scoped-goals', name);
const declarations = name => parseSop(readFileSync(scopedFile(name), 'utf8'));
const turnRules = loadGraphRules(scopedFile('turn'));
const projectionRules = loadGraphRules(scopedFile('rules'));
const linkRules = loadGraphRules(scopedFile('link'));
const reuseRules = new Map(declarations('reuse').map(selection => {
  const stage = attrFirst(selection, 'stage');
  const rules = loadGraphRules(stageFile(stage, 'rules'));
  const include = attrValues(selection, 'include');
  const exclude = attrValues(selection, 'exclude');
  const known = new Set(rules.map(rule => rule.id));
  if ([...include, ...exclude].some(id => !known.has(id))) {
    throw new TypeError('Unknown shared rule in scoped goal projection of ' + stage);
  }
  return [stage, rules.filter(rule => (!include.length || include.includes(rule.id)) && !exclude.includes(rule.id))];
}));
const [policy] = declarations('policy');
const pattern = (field, flags) => new RegExp(attrFirst(policy, field), flags);
const sentencePattern = pattern('sentence', 'gu');
const gapPattern = new RegExp(`^(?:${attrFirst(policy, 'gap')})$`, 'u');
const edgePattern = new RegExp(`^(?:${attrFirst(policy, 'edge')})$`, 'u');
const embeddedApostrophe = pattern('embedded_apostrophe', 'gu');
const apostrophe = pattern('apostrophe', 'u');
const schema = new SchemaValidator(['command-candidate', 'command-roles', 'question-goal', 'scoped-goals']
  .map(name => new URL(`../../../knowledge/schema/semantic/${name}.sop`, import.meta.url)));

const syntaxTypes = new Set(['syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination']);
const proofRefs = { turn: 'ref', current: 'ref', clause: 'ref', syntax: 'ref', opening: 'ref', span: 'ref', text: 'string' };

function sentenceSlices(text) {
  if (typeof text !== 'string' || text.length > 16000 || apostrophe.test(text.replace(embeddedApostrophe, ''))) return [];
  const slices = Array.from(text.matchAll(sentencePattern), match => ({
    start: match.index, end: match.index + match[0].length, text: match[0],
  }));
  let end = 0;
  for (const [index, slice] of slices.entries()) {
    if (!(index ? gapPattern : edgePattern).test(text.slice(end, slice.start))) return [];
    end = slice.end;
  }
  return edgePattern.test(text.slice(end)) ? slices : [];
}

function distinctAddresses(wires) {
  return new Set(wires.map(wire => wire.id)).size === wires.length;
}

function fieldKey(owner, field, occurrence) {
  return JSON.stringify([owner, field, String(occurrence)]);
}

// The reader's alignment assigns each word once. Verify the archived proof
// against that same contract and retain the original wires and offsets.
function verifiedSpans(turn, syntax, spans) {
  if (!spans.length || spans.length > 512) return null;
  const text = attrFirst(turn, 'text');
  const alignment = validateSyntax(text, formatSop(syntax));
  if (!alignment.valid || alignment.placements.length !== spans.length) return null;
  const byField = new Map(spans.map(span => [
    fieldKey(attrFirst(span, 'source'), attrFirst(span, 'field'), attrFirst(span, 'occurrence')), span,
  ]));
  const occurrences = new Map();
  const words = wordsOf(text);
  return alignment.placements.map(({ wire, key, first, last }) => {
    const field = fieldKey(wire, key, 0);
    const occurrence = (occurrences.get(field) ?? 0) + 1;
    occurrences.set(field, occurrence);
    const span = byField.get(fieldKey(wire, key, occurrence));
    const start = words[first].start;
    const end = words[last].end;
    return attrFirst(span, 'turn') === turn.id && attrFirst(span, 'first') === String(first)
      && attrFirst(span, 'last') === String(last) && attrFirst(span, 'start') === String(start)
      && attrFirst(span, 'end') === String(end) && attrFirst(span, 'text') === text.slice(start, end)
      ? { span, start, end, owner: wire } : null;
  });
}

function references(wire) {
  return Object.values(wire.attrs).flat().map(readVal).filter(value => value.kind === 'ref').map(value => value.v);
}

// Traverse syntax references and outgoing relations. Ownership is disjoint:
// a node shared between clauses, including a clause used as an argument,
// invalidates the sentence partition.
function syntaxComponents(syntax, clauses) {
  const inventory = new Map(syntax.map(wire => [wire.id, wire]));
  const outgoing = new Map();
  for (const wire of syntax.filter(wire => wire.type === 'syntax.relation')) {
    const from = attrFirst(wire, 'from');
    outgoing.set(from, [...(outgoing.get(from) ?? []), wire.id]);
    if (inventory.get(attrFirst(wire, 'to'))?.type === 'syntax.clause') return null;
  }

  const ownership = new Map();
  const components = clauses.map(clause => {
    const members = new Set([clause.id]);
    for (const id of members) {
      const member = inventory.get(id);
      if (!member || ownership.has(id) || (member.type === 'syntax.clause' && id !== clause.id)) return null;
      ownership.set(id, clause.id);
      for (const linked of [...references(member), ...(outgoing.get(id) ?? [])]) members.add(linked);
    }
    return { clause, members };
  });
  return ownership.size === syntax.length && !components.includes(null) ? components : null;
}

function alignScopes(input, turn, current) {
  const sentences = sentenceSlices(attrFirst(turn, 'text'));
  const clauses = input.byType('syntax.clause');
  if (sentences.length < 2 || sentences.length !== clauses.length) return [];
  const syntax = input.wires.filter(wire => syntaxTypes.has(wire.type));
  const spans = verifiedSpans(turn, syntax, input.byType('turn.lexical_span'));
  if (!spans || spans.includes(null)) return [];
  const components = syntaxComponents(syntax, clauses);
  if (!components) return [];

  const scopes = components.map(({ clause, members }) => {
    const local = spans.filter(({ owner }) => members.has(owner)).sort((a, b) => a.start - b.start);
    if (!local.some(({ span, owner }) => owner === clause.id && attrFirst(span, 'field') === 'verb')) return null;
    const sentence = sentences.find(({ start, end }) => start === local[0].start && end >= local.at(-1).end);
    if (!sentence) return null;
    const scope = input.makeWire(clause.id + '.sentence_scope', 'sem.clause_scope', {
      ...sentence, turn: turn.id, current: current.id, clause: clause.id, syntax: [...members],
      opening: local[0].span.id, span: local.map(({ span }) => span.id),
    }, proofRefs);
    const evidence = input.wires.filter(wire => members.has(wire.id)).concat(local.map(({ span }) => span));
    return { sentence, scope, evidence };
  });
  return scopes.includes(null) || new Set(scopes.map(({ sentence }) => sentence)).size !== sentences.length
    ? [] : scopes.sort((left, right) => left.sentence.start - right.sentence.start);
}

function run(wires, rules, addressScope) {
  return runGraphProgram(wires, rules, { addressScope }).wires;
}

function projectScope(shared, { scope, evidence }) {
  const original = [...shared, ...evidence];
  const seed = [...original, scope];
  const grounded = run(seed, projectionRules, scope.id);
  const derived = grounded.slice(seed.length);
  let result;
  if (derived.some(wire => wire.type === 'sem.command_root')) {
    const commands = run(grounded, reuseRules.get('command-candidate'), scope.id).filter(wire => wire.type !== 'sem.command_root');
    result = projectCommandRoles(commands, { grouping: 'evidence_first', catalog: [] });
  } else if (derived.some(wire => wire.type === 'ground.question_scope')) {
    result = new Circuit(run(grounded, reuseRules.get('question-goals'), scope.id));
  } else {
    return null;
  }
  const [root, extra] = result.byType('sem.request_goal');
  if (!root || extra) return null;
  const linked = new Circuit(run(result.wires, linkRules, scope.id));
  if (attrFirst(linked.get(root.id), 'scope') !== scope.id) {
    throw new TypeError('Scoped goal is missing its original sentence evidence');
  }
  const [slice] = semanticGoalCircuits(linked);
  const originalIds = new Set(original.map(wire => wire.id));
  return slice.wires.filter(wire => !originalIds.has(wire.id));
}

// Experimental entry for a trusted current-turn reader circuit. Keep the
// complete original input and expose only reachable, clause-local projections.
export function interpretScopedSemanticGoals(semanticCircuit) {
  const wires = Array.isArray(semanticCircuit) ? semanticCircuit : semanticCircuit.wires;
  if (!distinctAddresses(wires) || wires.some(wire => wire.type === 'sem.clause_scope'
      || wire.type === 'sem.request_goal' || wire.type === 'ground.scoped_turn')) {
    throw new TypeError('Scoped goals require a fresh reader circuit with distinct addresses');
  }
  const circuit = new Circuit(wires);
  const gate = run(wires, turnRules, 'scoped_goals').slice(wires.length)[0];
  const turn = circuit.get(attrFirst(gate, 'turn'));
  const current = circuit.get(attrFirst(gate, 'current'));
  const context = current ? references(current).map(id => circuit.get(id)) : [];
  const scopes = turn && context.every(wire => wire?.type === 'turn.context') ? alignScopes(circuit, turn, current) : [];
  if (scopes.some(({ scope }) => circuit.get(scope.id))) throw new TypeError('Scoped goal address collides with reader evidence');
  const projected = scopes.map(scope => projectScope([turn, current, ...context], scope)).filter(Boolean);
  if (!projected.length) return { status: 'unsupported', circuit, roots: [], goalCircuits: [], scopes: [] };

  const inserted = new Map(scopes.map(({ scope }) => [scope.id, scope]));
  for (const slice of projected) {
    for (const wire of slice) {
      const prior = inserted.get(wire.id);
      if (circuit.get(wire.id) || (prior && !isDeepStrictEqual(prior, wire))) {
        throw new TypeError('Scoped goal address collides with other evidence');
      }
      inserted.set(wire.id, wire);
    }
  }
  const added = [...inserted.values()];
  const checked = schema.validate(added, { strictUnknownTypes: true, referenceWires: [...wires, ...added] });
  if (!checked.ok) throw new TypeError('Invalid scoped goal circuit: ' + JSON.stringify(checked.violations[0]));
  for (const wire of added) circuit.addWire(wire);
  const roots = circuit.byType('sem.request_goal');
  return {
    status: roots.length === scopes.length ? 'complete' : 'partial',
    circuit, roots, goalCircuits: semanticGoalCircuits(circuit), scopes: circuit.byType('sem.clause_scope'),
  };
}
