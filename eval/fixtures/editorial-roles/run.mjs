import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { wordsOf } from '../../../../soplang-nlu/lib/syntax.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { Circuit } from '../../../src/core/circuit.mjs';
import { attrFirst, parseSop } from '../../../src/core/sop.mjs';
import { parseGraphRules, runGraphProgram } from '../../../src/core/graph-rules.mjs';
import { SchemaValidator } from '../../../src/core/schema-validator.mjs';
import { digest } from '../../external/sample.mjs';
import { selectEditorialRoles } from './select.mjs';

const local = name => new URL(name, import.meta.url);
const read = name => readFileSync(local(name), 'utf8');
const modelFiles = ['rules.sop', 'bind.sop', 'lexemes.sop'];
const [observationRules, bindingRules, lexemes] = modelFiles.map(read);
const observation = parseGraphRules(observationRules);
const binding = parseGraphRules(bindingRules);
const vocabulary = parseSop(lexemes);
const validator = new SchemaValidator([local('schema.sop')]);

// Offsets come from the admitted envelope or the SOP capture. JavaScript
// checks slicing, lexical coverage, and arithmetic on source coordinates.
function windows(input) {
  const circuit = new Circuit(input);
  const [turn] = circuit.byType('turn.input');
  const text = attrFirst(turn, 'text');
  const spans = circuit.byType('turn.lexical_span').filter(wire => attrFirst(wire, 'turn') === turn.id);
  const add = [];
  const kinds = { turn: 'ref', evidence: 'ref', passage: 'ref', window: 'ref', span: 'ref', source: 'ref', text: 'string' };
  const admitted = circuit.byType('turn.passage').filter(wire => attrFirst(wire, 'turn') === turn.id);
  const candidates = admitted.length ? admitted : circuit.byType('editorial.boundary');
  if (candidates.length !== 1) return add;
  const [candidate] = candidates;
  const passage = candidate.type === 'turn.passage';
  let headerStart, headerEnd, sourceStart, sourceEnd;
  if (passage) {
    const header = text.slice(0, Number(attrFirst(candidate, 'directive_end')));
    headerStart = header.length - header.trimStart().length;
    headerEnd = header.trimEnd().length;
    sourceStart = Number(attrFirst(candidate, 'start'));
    sourceEnd = Number(attrFirst(candidate, 'end'));
    if (text.slice(sourceStart, sourceEnd) !== attrFirst(candidate, 'text')) return add;
  } else {
    const [leading, directive, separator, body] = ['leading', 'directive', 'separator', 'body'].map(key => attrFirst(candidate, key));
    if (attrFirst(candidate, 'turn') !== turn.id || !text.startsWith(leading + directive + separator + body)) return add;
    headerStart = leading.length;
    headerEnd = headerStart + directive.length;
    sourceStart = headerEnd + separator.length;
    sourceEnd = sourceStart + body.length;
  }
  if (headerEnd <= headerStart || sourceStart < headerEnd || sourceEnd <= sourceStart || sourceEnd > text.length) return add;
  const header = text.slice(headerStart, headerEnd);
  const headerSpans = spans.filter(wire => Number(attrFirst(wire, 'start')) >= headerStart
    && Number(attrFirst(wire, 'end')) <= headerEnd
    && text.slice(Number(attrFirst(wire, 'start')), Number(attrFirst(wire, 'end'))) === attrFirst(wire, 'text'));
  if (!wordsOf(header).every(word => headerSpans.some(span => Number(attrFirst(span, 'start')) <= headerStart + word.start
      && Number(attrFirst(span, 'end')) >= headerStart + word.end))) return add;

  const id = 'experiment.editorial.window';
  add.push(circuit.makeWire(id, 'editorial.window', {
    turn: turn.id, evidence: candidate.id, ...(passage && { passage: candidate.id }),
    header_start: headerStart, header_end: headerEnd, source_start: sourceStart, source_end: sourceEnd,
  }, kinds));
  for (const [index, span] of headerSpans.entries()) {
    add.push(circuit.makeWire(id + '.' + index, 'editorial.header_word', {
      window: id, span: span.id, source: attrFirst(span, 'source'), field: attrFirst(span, 'field'), text: attrFirst(span, 'text'),
    }, kinds));
  }
  return add;
}

export function analyze(circuit) {
  const first = runGraphProgram([...circuit.wires, ...vocabulary], observation).wires;
  const result = runGraphProgram([...first, ...windows(first)], binding).wires;
  const checked = validator.validate(result.filter(wire => wire.type.startsWith('editorial.')),
    { strictUnknownTypes: true, referenceWires: result });
  if (!checked.ok) throw new Error(JSON.stringify(checked.violations));
  return new Circuit(result);
}

const interval = (wire, kind) => ({
  start: Number(attrFirst(wire, kind + '_start')), end: Number(attrFirst(wire, kind + '_end')),
});
const identical = (a, b) => a && b && a.start === b.start && a.end === b.end;
const present = slot => Number.isSafeInteger(slot?.start) && Number.isSafeInteger(slot?.end);
function candidateRole(circuit, window, operation) {
  if (!window) throw new Error('No attested source window');
  return { operation, source: interval(window, 'source'), transformation: interval(window, 'header'),
    via: circuit.get(attrFirst(window, 'evidence')).type === 'turn.passage' ? 'admitted' : 'colon_proposal' };
}

function existing(circuit) {
  const goals = circuit.byType('plan.edit_goal');
  const steps = circuit.byType('plan.edit_step');
  const roles = goals.flatMap(goal => {
    const passage = circuit.get(attrFirst(goal, 'passage'));
    if (passage?.type !== 'turn.passage') return [];
    const input = circuit.get(attrFirst(passage, 'turn'));
    if (input?.type !== 'turn.input') return [];
    const header = attrFirst(input, 'text').slice(0, Number(attrFirst(passage, 'directive_end')));
    const step = steps.some(wire => attrFirst(wire, 'goal') === goal.id && attrFirst(wire, 'passage') === passage.id);
    const requirement = attrFirst(goal, 'requirement');
    return [{
      operation: requirement === 'expand_contractions' ? 'compound_edit' : 'style_rewrite',
      source: { start: Number(attrFirst(passage, 'start')), end: Number(attrFirst(passage, 'end')) },
      transformation: { start: header.length - header.trimStart().length, end: header.trimEnd().length },
      step,
    }];
  });
  return { goals: goals.length, steps: steps.length, roles };
}

function score(roles, gold) {
  // Leave obligations with no bound role open. A candidate may still match
  // the two measured intervals without covering a separate source selector.
  const matchingSourceAndOperation = roles.filter(role => gold.eligibility === 'editorial'
    && role.operation === gold.operation && identical(role.source, gold.slots.source));
  const exact = matchingSourceAndOperation.filter(role => identical(role.transformation, gold.slots.transformation));
  const executable = exact.filter(role => role.step && !present(gold.slots.sourceReference));
  return {
    proposed: roles.length, exactSourceAndOperation: matchingSourceAndOperation.length,
    exactRolePairs: exact.length, falseAccepted: roles.length - exact.length,
    exactButSelectorOpen: exact.length && present(gold.slots.sourceReference) ? exact.length : 0,
    executable: executable.length,
  };
}

export async function run() {
  const { rows, manifestDigest, selectionDigest } = selectEditorialRoles();
  const frozen = JSON.parse(read('brainvss.json'));
  const gold = JSON.parse(read('gold.json'));
  for (const data of [frozen, gold]) {
    if (data.manifestDigest !== manifestDigest || data.selectionDigest !== selectionDigest) throw new Error('Wrong panel binding');
  }
  if (frozen.parseDigest !== digest(JSON.stringify(frozen.prefixReads)) || frozen.prefixReads.length !== rows.length
      || gold.cases.length !== rows.length) throw new Error('Invalid panel checksum');
  let upcoming;
  const app = await createSynthesizer({ nluReader: { name: 'frozen-editorial', async parse(text) {
    const item = upcoming.shift();
    if (!item || text !== item.text) throw new Error('Frozen read order mismatch');
    return { ...item.read, candidateCount: item.read.candidates };
  } } });
  const observations = [];
  try {
    for (const [index, row] of rows.entries()) {
      const recorded = frozen.prefixReads[index];
      const expected = gold.cases[index];
      const dialogue = [...row.preceding, row.prompt];
      if (recorded.id !== row.id || expected.id !== row.id || expected.promptDigest !== row.promptDigest
          || recorded.parses.length !== dialogue.length) throw new Error('Mismatched dialogue record');
      for (const slot of Object.values(expected.slots)) {
        if (present(slot) && (slot.start < 0 || slot.start >= slot.end || slot.end > row.prompt.length)) throw new Error('Invalid gold span');
      }
      upcoming = dialogue.map((text, turn) => ({ text, read: recorded.parses[turn] }));
      const session = app.createSession();
      let turn;
      for (const text of dialogue) turn = await session.turn(text);
      if (upcoming.length) throw new Error('Unread frozen syntax');
      const graph = analyze(turn.circuit);
      const planner = existing(turn.circuit);
      const nominated = graph.byType('editorial.nomination').length > 0;
      const roles = graph.byType('editorial.roles').map(record => ({
        ...candidateRole(graph, graph.get(attrFirst(record, 'window')), attrFirst(record, 'operation')),
        step: graph.byType('editorial.executable').some(wire => attrFirst(wire, 'roles') === record.id),
      }));
      observations.push({ id: row.id, cohort: row.cohort, eligible: expected.eligibility,
        operation: expected.operation, reader: turn.meta.nluStatus,
        planner: { goals: planner.goals, steps: planner.steps, ...score(planner.roles, expected) },
        currentPlan: turn.stages.find(stage => stage.name === 'syntax_to_plan')?.outputCount > 0,
        nomination: { proposed: nominated, falseAccepted: nominated && expected.eligibility !== 'editorial' },
        roles: score(roles, expected), proposed: roles,
      });
    }
  } finally { await app.close(); }
  const counts = key => Object.fromEntries(Object.entries(observations[0][key]).map(([field]) =>
    [field, observations.reduce((sum, row) => sum + Number(row[key][field]), 0)]));
  return { selectionDigest, parseDigest: frozen.parseDigest,
    model: Object.fromEntries(modelFiles.map(file => [file, digest(read(file))])),
    planner: counts('planner'), nomination: counts('nomination'), roles: counts('roles'), rows: observations };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(await run(), null, 2));
