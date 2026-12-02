import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { attrFirst, readVal, writeVal } from '../../../src/core/sop.mjs';
import { runGraphProgram, parseGraphRules } from '../../../src/core/graph-rules.mjs';
import { Circuit } from '../../../src/core/circuit.mjs';
import { SchemaValidator } from '../../../src/core/schema-validator.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { fixtureStore, validateFacts } from '../discourse-reference/factual-evidence.mjs';
import { validateCases } from '../discourse-reference/validate.mjs';

const rules = parseGraphRules(readFileSync(new URL('./rules.sop', import.meta.url), 'utf8'));
export const validator = new SchemaValidator([new URL('./schema.sop', import.meta.url)]);
const scoped = (number, id) => 't' + number + '.' + id;
const selectedTypes = new Set([
  'turn.input', 'turn.context', 'turn.lexical_span', 'syntax.clause', 'syntax.relation', 'syntax.nominal',
  'plan.goal', 'plan.step', 'tool.lookup', 'tool.result', 'exec.receipt',
  'kb.record', 'chat.reply', 'session.focus', 'ground.description_target',
  'sem.reference_form', 'sem.mention', 'sem.reference_site', 'sem.reference_candidate',
  'sem.reference', 'sem.candidate_set', 'sem.resolution_state',
]);

function scopeWire(wire, number) {
  const attrs = Object.fromEntries(Object.entries(wire.attrs).map(([key, values]) => [key, values.map(value => {
    const parsed = readVal(value);
    const isReceiptAddress = wire.type === 'exec.receipt' && ['activation', 'writes'].includes(key);
    return parsed.kind === 'ref' || isReceiptAddress ? writeVal(scoped(number, parsed.v), parsed.kind) : value;
  })]));
  return { id: scoped(number, wire.id), type: wire.type, attrs };
}

// Projection only namespaces addresses, checks literal spans, and carries
// raw result handles across the turn-local address boundary.
export function project(history) {
  const circuit = new Circuit();
  function append(id, type, fields, kinds) {
    circuit.addWire(circuit.makeWire(id, type, fields, kinds));
  }
  for (const [index, turn] of history.entries()) {
    const number = index + 1;
    const source = turn.circuit;
    const text = attrFirst(source.get('turn.input'), 'text');
    for (const wire of source.wires.filter(wire => selectedTypes.has(wire.type))) {
      if (wire.type === 'turn.lexical_span') {
        const start = Number(attrFirst(wire, 'start')), end = Number(attrFirst(wire, 'end'));
        if (attrFirst(wire, 'turn') !== 'turn.input' || start < 0 || end <= start || end > text.length
          || text.slice(start, end) !== attrFirst(wire, 'text')) continue;
      }
      circuit.addWire(scopeWire(wire, number));
    }
    const [reply] = source.byType('chat.reply');
    if (!reply || source.byType('chat.reply').length !== 1) throw new Error('Ambiguous replay reply');
    append('t' + number + '.frame', 'continuity.frame', {
      turn: scoped(number, 'turn.input'), context: scoped(number, 'turn.context'), reply: scoped(number, reply.id), number,
    }, { turn: 'ref', context: 'ref', reply: 'ref' });
    for (const result of source.byType('tool.result')) {
      append(scoped(number, result.id + '.address'), 'continuity.result_address', {
        result: scoped(number, result.id), address: result.id,
      }, { result: 'ref', address: 'string' });
    }
    for (const phrase of [...source.byType('sem.nominal_phrase'), ...source.byType('sem.tentative_nominal_phrase')]) {
      const start = Number(attrFirst(phrase, 'start')), end = Number(attrFirst(phrase, 'end'));
      const surface = attrFirst(phrase, 'text');
      if (attrFirst(phrase, 'turn') !== 'turn.input' || text.slice(start, end) !== surface || start >= end) continue;
      append(scoped(number, phrase.id), 'continuity.body', {
        turn: scoped(number, 'turn.input'), root: scoped(number, attrFirst(phrase, 'root')),
        governor: scoped(number, attrFirst(phrase, 'governor')), role: attrFirst(phrase, 'role'),
        start, end, text: surface,
      }, { turn: 'ref', root: 'ref', governor: 'ref', text: 'string' });
    }
  }
  return circuit.wires;
}

export function continuity(wires) {
  const result = runGraphProgram(wires, rules).wires;
  const local = result.filter(wire => wire.type.startsWith('continuity.') || wire.type === 'fixture.binding');
  const checked = validator.validate(local, { strictUnknownTypes: true, referenceWires: result });
  if (!checked.ok) throw new Error('Invalid continuity evidence: ' + JSON.stringify(checked.violations[0]));
  return new Circuit(result);
}

const abstain = { status: 'abstain' };
function mentions(row, history) {
  const { turn, start, end, text } = row.referring;
  const { circuit } = history[turn];
  return circuit.byType('sem.mention').filter(mention => {
    const span = circuit.get(attrFirst(mention, 'span'));
    return Number(attrFirst(span, 'start')) === start && Number(attrFirst(span, 'end')) === end
      && attrFirst(span, 'text') === text;
  });
}

function latestFocus(row, history) {
  if (!mentions(row, history).length) return abstain;
  for (let previous = row.referring.turn - 1; previous >= 0; previous--) {
    const focus = history[previous].circuit.byType('session.focus').find(wire =>
      attrFirst(wire, 'kind') === 'description' && Number(attrFirst(wire, 'turn')) === previous + 1);
    if (!focus) continue;
    const text = attrFirst(focus, 'entity');
    const start = row.turns[previous].indexOf(text);
    return { status: 'bound', targets: [{ turn: previous, start, end: start + text.length, text }] };
  }
  return abstain;
}

function candidateDecision(row, history, graph) {
  const [mention, competing] = mentions(row, history);
  if (!mention || competing) return abstain;
  const anchor = scoped(row.referring.turn + 1, mention.id);
  const occurrences = graph.byType('continuity.occurrence').filter(wire => attrFirst(wire, 'anchor') === anchor);
  if (occurrences.length !== 1) return abstain;
  const [occurrence] = occurrences;
  const member = graph.byType('continuity.member').filter(wire => attrFirst(wire, 'occurrence') === occurrence.id);
  const source = (origin) => ({
    turn: Number(attrFirst(origin, 'number')) - 1, start: Number(attrFirst(origin, 'start')),
    end: Number(attrFirst(origin, 'end')), text: attrFirst(origin, 'text'),
  });
  const origins = graph.byType('continuity.origin');
  if (graph.byType('continuity.ambiguity').some(wire => attrFirst(wire, 'occurrence') === occurrence.id)) {
    const antecedents = new Set(graph.byType('continuity.proposal')
      .filter(wire => attrFirst(wire, 'current') === occurrence.id).map(wire => attrFirst(wire, 'earlier')));
    return { status: 'ambiguous', targets: origins.filter(origin => antecedents.has(attrFirst(origin, 'occurrence'))).map(source) };
  }
  if (member.length !== 1) return abstain;
  const entity = graph.get(attrFirst(member[0], 'entity'));
  const origin = graph.get(attrFirst(entity, 'origin'));
  return { status: 'bound', targets: [source(origin)] };
}

const key = ({ turn, start, end, text }) => JSON.stringify([turn, start, end, text]);
export function verdict(row, decision) {
  const wanted = (row.targets ?? []).map(target => key(target.mention)).sort();
  const actual = (decision.targets ?? []).map(key).sort();
  const exact = JSON.stringify(actual) === JSON.stringify(wanted);
  if (decision.status === 'abstain') return row.expected === 'bound' || row.expected === 'ambiguous' ? 'unresolved' : 'control_abstention';
  if (decision.status === 'bound') return row.expected === 'bound' && exact ? 'correct_identity' : 'false_merge';
  return row.expected === 'ambiguous' && exact ? 'correct_ambiguity' : 'wrong_ambiguity';
}

export async function run({ transform = wires => wires } = {}) {
  const folder = new URL('../discourse-reference/', import.meta.url);
  const manifest = readFileSync(new URL('factual.json', folder), 'utf8');
  const { rows, facts } = JSON.parse(manifest);
  validateCases(rows);
  validateFacts(facts, rows);
  const selection = rows.map(({ id, turns }) => ({ id, turns }));
  const snapshot = loadSyntaxSnapshot(new URL('factual.brainvss.json', folder));
  const reader = replaySyntaxReader(snapshot, selection, {
    pool: 'authored-factual-discourse-reference', manifestDigest: digest(manifest), percent: 100,
    sampleSeed: 'factual-discourse-reference-v1', nlu: 'brainvss',
  });
  const app = await createSynthesizer({ ...fixtureStore(facts), nluReader: reader });
  const observed = [];
  try {
    for (const row of rows) {
      const session = app.createSession();
      const history = [];
      for (const text of row.turns) history.push(await session.turn(text));
      const data = continuity(transform(project(history)));
      const baseline = latestFocus(row, history);
      const candidate = candidateDecision(row, history, data);
      observed.push({ id: row.id, expected: row.expected, baseline, candidate,
        baselineVerdict: verdict(row, baseline), candidateVerdict: verdict(row, candidate),
        transitions: data.byType('continuity.transition').length });
    }
    reader.finish();
  } finally { await app.close(); }
  const count = (field) => Object.fromEntries(Object.entries(Object.groupBy(observed, row => row[field]))
    .map(([status, rows]) => [status, rows.length]));
  return { manifest: digest(manifest), snapshot: snapshot.parseDigest,
    baseline: count('baselineVerdict'), candidate: count('candidateVerdict'), rows: observed };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(await run(), null, 2));
}
