import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Circuit } from '../../../src/core/circuit.mjs';
import { attrFirst, attrValues, parseSop } from '../../../src/core/sop.mjs';
import { normalizeLabel } from '../../../src/knowledge-pack/label.mjs';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';

const corpus = readFileSync(new URL('./cases.json', import.meta.url), 'utf8');
const cases = JSON.parse(corpus);
const selection = cases.map(({ id, prompt }) => ({ id, turns: [prompt] }));
const binding = {
  pool: 'authored-description-transfer', manifestDigest: digest(corpus), percent: 100,
  sampleSeed: 'description-transfer-v1', nlu: 'brainvss',
};
const snapshotPath = fileURLToPath(new URL('./brainvss.json', import.meta.url));
const defaultRuntime = fileURLToPath(new URL('../../../', import.meta.url));

function buildRecords() {
  const circuit = new Circuit();
  for (const { id, label, relation, records } of cases.filter(({ label }) => label)) {
    const add = (recordId, fields) => circuit.addWire(circuit.makeWire(recordId, 'kb.record', {
      label, relation, source: 'description-transfer', source_id: recordId, ...fields,
    }, { label: 'string', value: 'string', source_id: 'string' }));
    records.forEach((value, index) => add(`fact.${id}.${index + 1}`, { value }));
    add(`decoy.${id}.relation`, {
      relation: relation === 'description' ? 'coordinates' : 'description',
      value: 'Unrelated fixture value for a different relation.',
    });
    add(`decoy.${id}.label`, {
      label: label + ' preface', value: 'Unrelated fixture value for a different label.',
    });
  }
  return circuit.wires;
}

const unique = (wires, predicate = () => true) => {
  const matches = wires.filter(predicate);
  return matches.length === 1 ? matches[0] : undefined;
};

function receiptFor(circuit, activation, output, scope) {
  if (!activation || !output) return false;
  const receipt = circuit.get('receipt.' + activation.id);
  return receipt?.type === 'exec.receipt' && attrFirst(receipt, 'activation') === activation.id
    && attrFirst(receipt, 'operation') === activation.type && attrFirst(receipt, 'scope') === scope
    && attrValues(receipt, 'writes').includes(output.id);
}

function justifiedAlternate({ choice, alternatives, exact, fallback, goal, clause, circuit, label }) {
  if (!choice || !exact || !fallback || exact.id === fallback.id) return false;
  const alternative = unique(alternatives, (wire) => wire.id === attrFirst(choice, 'alternative'));
  if (!alternative || attrFirst(alternative, 'goal') !== goal?.id) return false;
  const nominalId = attrFirst(alternative, 'nominal');
  const nominal = nominalId && circuit.get(nominalId);
  if (nominal?.type !== 'syntax.nominal' || !clause) return false;
  const isClauseTarget = attrFirst(clause, 'form') === 'interrogative'
    && ['subject', 'complement'].some((role) => attrValues(clause, role).includes(nominalId));
  const isDescriptionTarget = attrFirst(clause, 'form') === 'imperative' && circuit.byType('ground.description_target')
    .some((target) => attrFirst(target, 'source') === clause.id && attrFirst(target, 'target') === nominalId);
  if (!isClauseTarget && !isDescriptionTarget) return false;
  const article = attrFirst(alternative, 'article');
  const dependents = attrValues(nominal, 'dependent');
  const head = attrFirst(nominal, 'head');
  const expectedLabel = [...dependents.slice(1), head].join(' ');
  const fallbackRelation = attrFirst(fallback, 'relation');
  const methodId = attrFirst(exact, 'method');
  const method = methodId && circuit.get(methodId);
  const titleProbe = article === 'the' && fallbackRelation === 'description';
  const kindProbe = ['a', 'an'].includes(article) && fallbackRelation === 'kind_definition'
    && method?.type === 'plan.method' && attrFirst(method, 'operation') === 'lookup'
    && attrValues(method, 'relation').length === 0;
  return attrFirst(exact, 'relation') === 'description' && (titleProbe || kindProbe)
    && dependents[0] === article && Boolean(head) && expectedLabel !== label
    && [article, expectedLabel].join(' ') === label && attrFirst(alternative, 'label') === expectedLabel
    && attrFirst(fallback, 'label') === expectedLabel
    && attrFirst(exact, 'method') === attrFirst(fallback, 'method')
    && attrFirst(exact, 'limit') === attrFirst(fallback, 'limit');
}

export function inspect(testCase, turn) {
  const { id, family, label, relation, records } = testCase;
  const outcomes = turn.stages.map(({ name, outputCount }) => [name, outputCount]);
  const result = { id, family, expected: label ? 'lookup' : 'no_lookup', reader: turn.meta.nluStatus,
    status: turn.meta.status, outcomes };
  if (turn.meta.nluStatus !== 'ok') return { ...result, matched: null, checks: null };
  const stages = new Map(turn.stages.map(({ name, output }) => [name, parseSop(output)]));
  const [grounding, refinement, lowering, execution, selectionStage, realization] = [
    'syntax_to_plan', 'plan_refinement', 'plan_to_tool', 'tool_execution', 'result_to_reply', 'realization',
  ].map((name) => stages.get(name));
  const goals = grounding.filter(({ type }) => type === 'plan.goal');
  const steps = refinement.filter(({ type }) => type === 'plan.step');
  const calls = lowering.filter(({ type }) => type === 'tool.lookup' || type === 'tool.graph_lookup');
  const toolResults = execution.filter(({ type }) => type === 'tool.result');
  const replies = realization.filter(({ type }) => type === 'chat.reply');
  if (!label) {
    const checks = {
      noLookupGoal: goals.length === 0,
      noLookupExecution: steps.length === 0 && calls.length === 0 && toolResults.length === 0,
      disposition: turn.meta.status === 'unsupported' && replies.length === 1,
    };
    return { ...result, lookupGoals: goals.length, checks, matched: Object.values(checks).every(Boolean) };
  }

  const expectedStatus = records.length === 0 ? 'missing' : records.length === 1 ? 'found' : 'ambiguous';
  const expectedEvidence = records.map((_, index) => `fact.${id}.${index + 1}`);
  const goal = unique(goals);
  const clause = goal && turn.circuit.get(attrFirst(goal, 'source'));
  const alternatives = grounding.filter(({ type }) => type === 'plan.label_alternative');
  const choices = refinement.filter(({ type }) => type === 'plan.label_choice');
  const choice = unique(choices);
  const exact = choice
    ? unique(steps, ({ id }) => id === attrFirst(choice, 'exact'))
    : unique(steps);
  const fallback = choice && unique(steps, ({ id }) => id === attrFirst(choice, 'fallback'));
  const validStep = (step) => Boolean(step && goal && attrFirst(step, 'goal') === goal.id
    && attrFirst(step, 'operation') === 'lookup');
  const goldStep = (step) => validStep(step) && attrFirst(step, 'relation') === relation;
  const validChoice = steps.length === 2 && choices.length === 1 && validStep(fallback)
    && justifiedAlternate({ choice, alternatives, exact, fallback, goal, clause, circuit: turn.circuit, label });
  const allowedSteps = validChoice ? [exact, fallback] : exact ? [exact] : [];
  const probeFor = (step) => ({
    step,
    call: unique(calls, (wire) => wire.type === 'tool.lookup' && attrFirst(wire, 'input') === step.id),
    result: unique(toolResults, (wire) => attrFirst(wire, 'step') === step.id),
  });
  const probes = allowedSteps.map(probeFor);
  const [exactProbe, fallbackProbe] = probes;
  const reply = unique(replies);
  const selected = probes.find(({ result }) => result?.id && result.id === attrFirst(reply, 'source'));
  const toolResult = selected?.result;
  const render = unique(selectionStage.filter(({ type }) => type === 'cnl.render'));
  const templateId = attrFirst(reply, 'template');
  const template = templateId && turn.circuit.get(templateId);
  const exactMissing = attrFirst(exactProbe?.result, 'status') === 'missing';
  const fallbackUsable = attrFirst(fallbackProbe?.result, 'status') === 'found'
    && attrValues(fallbackProbe?.result, 'evidence').length === 1;
  const kindNeedsClarification = attrFirst(fallbackProbe?.step, 'relation') === 'kind_definition'
    && ['found', 'ambiguous'].includes(attrFirst(fallbackProbe?.result, 'status'));
  const preferred = exactMissing && (fallbackUsable || kindNeedsClarification) ? fallbackProbe : exactProbe;

  const evidence = attrValues(toolResult, 'evidence').sort();
  const recordWires = execution.filter(({ type }) => type === 'kb.record');
  const recordsById = new Map(recordWires.map((wire) => [wire.id, wire]));
  const referencedRecords = new Set(probes.flatMap(({ result }) => attrValues(result, 'evidence')));
  const validResultEdge = ({ step, result }) => result
    && attrFirst(result, 'label') === attrFirst(step, 'label')
    && attrFirst(result, 'relation') === attrFirst(step, 'relation');
  const provenanceMatch = (wire, probe) => Boolean(wire && probe
    && attrFirst(wire, 'source') === 'description-transfer' && attrFirst(wire, 'source_id') === wire.id
    && typeof attrFirst(wire, 'label') === 'string'
    && normalizeLabel(attrFirst(wire, 'label')) === normalizeLabel(attrFirst(probe.step, 'label'))
    && attrFirst(wire, 'relation') === attrFirst(probe.step, 'relation')
    && receiptFor(turn.circuit, probe.call, wire, 'tool_execution'));
  const supportedEvidence = (probe) => {
    const evidence = attrValues(probe.result, 'evidence');
    const status = attrFirst(probe.result, 'status');
    const value = attrFirst(probe.result, 'value');
    if (new Set(evidence).size !== evidence.length || !evidence.every((id) => provenanceMatch(recordsById.get(id), probe))) {
      return false;
    }
    if (status === 'found') return evidence.length > 0 && typeof value === 'string'
      && evidence.every((id) => attrFirst(recordsById.get(id), 'value') === value);
    if (status === 'ambiguous') return evidence.length > 0 && value === undefined;
    return ['missing', 'unavailable'].includes(status) && evidence.length === 0 && value === undefined;
  };
  const checks = {
    grounding: Boolean(goal && attrFirst(goal, 'label') === label && attrFirst(goal, 'relation') === relation
      && clause?.type === 'syntax.clause'),
    refinement: Boolean(goldStep(exact) && attrFirst(exact, 'label') === label
      && (validChoice || (choices.length === 0 && steps.length === 1))),
    invocation: probes.length > 0 && calls.length === probes.length && toolResults.length === probes.length
      && probes.every((probe) => validResultEdge(probe)
        && receiptFor(turn.circuit, probe.call, probe.result, 'tool_execution')),
    result: Boolean(toolResult && selected === preferred && goldStep(selected.step) && validResultEdge(selected)
      && attrFirst(goal, 'label') === label && attrFirst(goal, 'relation') === relation
      && attrFirst(toolResult, 'status') === expectedStatus
      && attrFirst(toolResult, 'value') === (records.length === 1 ? records[0] : undefined)),
    provenance: evidence.length === expectedEvidence.length
      && evidence.every((recordId, index) => recordId === expectedEvidence[index])
      && recordWires.length === referencedRecords.size
      && probes.every(supportedEvidence)
      && expectedEvidence.every((recordId, index) => {
        const wire = recordsById.get(recordId);
        return provenanceMatch(wire, selected) && attrFirst(wire, 'relation') === relation
          && attrFirst(wire, 'value') === records[index];
      }),
    disposition: Boolean(reply && render && toolResult && attrValues(render, 'input').length === 2
      && attrValues(render, 'input').includes(toolResult.id)
      && attrValues(render, 'input').includes(templateId) && template?.type === 'cnl.template'
      && attrFirst(template, 'status') === expectedStatus
      && receiptFor(turn.circuit, render, reply, 'realization')
      && attrFirst(reply, 'text') === turn.reply && attrFirst(reply, 'result') === expectedStatus && turn.meta.status === expectedStatus
      && (expectedStatus === 'found' ? turn.reply === records[0] : !records.some((value) => turn.reply.includes(value)))),
  };
  return { ...result, lookupGoals: goals.length, checks, matched: Object.values(checks).every(Boolean) };
}

export async function runDescriptionTransfer({ record = false, runtimeDir = defaultRuntime } = {}) {
  const reader = record
    ? recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), selection)
    : replaySyntaxReader(loadSyntaxSnapshot(snapshotPath), selection, binding);
  let synthesizer;
  const rows = [];
  try {
    const { createSynthesizer } = await import(pathToFileURL(resolve(runtimeDir, 'src/index.mjs')).href);
    synthesizer = await createSynthesizer({ storage: 'memory', records: buildRecords(), nluReader: reader });
    for (const testCase of cases) {
      const session = synthesizer.createSession();
      const turn = await session.turn(testCase.prompt, { captureStages: true });
      rows.push(inspect(testCase, turn));
    }
    if (record) reader.save(snapshotPath, binding);
    else reader.finish();
  } finally {
    try { await synthesizer?.close(); } finally { await reader.close?.(); }
  }

  const positives = rows.filter(({ expected }) => expected === 'lookup');
  const negatives = rows.filter(({ expected }) => expected === 'no_lookup');
  const grounded = rows.filter(({ lookupGoals }) => lookupGoals > 0);
  const correctlyGrounded = positives.filter(({ checks }) => checks?.grounding);
  return {
    corpus: binding.manifestDigest,
    cases: rows.length,
    readerErrors: rows.filter(({ reader }) => reader === 'error' || reader === 'unavailable').length,
    readerUnscored: rows.filter(({ matched }) => matched === null).length,
    groundings: grounded.length,
    groundingPrecision: [correctlyGrounded.length, grounded.length],
    groundingRecall: [correctlyGrounded.length, positives.length],
    positiveMatches: [positives.filter(({ matched }) => matched === true).length, positives.length],
    negativeMatches: [negatives.filter(({ matched }) => matched === true).length, negatives.length],
    rows,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  let runtimeDir;
  let record = false;
  for (let i = 2; i < process.argv.length; i++) {
    const argument = process.argv[i];
    if (argument === '--record') record = true;
    else if (argument === '--runtime-dir' && process.argv[i + 1]) runtimeDir = process.argv[++i];
    else throw new Error('Usage: node eval/fixtures/description-transfer/run.mjs [--record] [--runtime-dir DIRECTORY]');
  }
  console.log(JSON.stringify(await runDescriptionTransfer({ record, runtimeDir }), null, 2));
}
