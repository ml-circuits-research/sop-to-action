import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Circuit } from '../../../src/core/circuit.mjs';
import { attrFirst, attrValues, parseSop } from '../../../src/core/sop.mjs';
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

function inspect(testCase, turn) {
  const { id, family, label, relation, records } = testCase;
  const outcomes = turn.stages.map(({ name, outputCount }) => [name, outputCount]);
  const result = { id, family, expected: label ? 'lookup' : 'no_lookup', reader: turn.meta.nluStatus,
    status: turn.meta.status, outcomes };
  if (turn.meta.nluStatus !== 'ok') return { ...result, matched: null, checks: null };
  const [grounding, refinement, lowering, execution, selectionStage, realization] = turn.stages.map(({ output }) => parseSop(output));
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
  const [goal] = goals;
  const [step] = steps;
  const [call] = calls;
  const [toolResult] = toolResults;
  const [reply] = replies;
  const render = selectionStage.filter(({ type }) => type === 'cnl.render');
  const clause = turn.circuit.get(attrFirst(goal, 'source'));
  const evidence = attrValues(toolResult, 'evidence').sort();
  const recordWires = execution.filter(({ type }) => type === 'kb.record');
  const checks = {
    grounding: goals.length === 1 && attrFirst(goal, 'label') === label && attrFirst(goal, 'relation') === relation
      && clause?.type === 'syntax.clause',
    refinement: steps.length === 1 && attrFirst(step, 'goal') === goal?.id && attrFirst(step, 'label') === label
      && attrFirst(step, 'relation') === relation && attrFirst(step, 'operation') === 'lookup',
    invocation: calls.length === 1 && call.type === 'tool.lookup' && attrFirst(call, 'input') === step?.id,
    result: toolResults.length === 1 && attrFirst(toolResult, 'step') === step?.id && attrFirst(toolResult, 'label') === label
      && attrFirst(toolResult, 'relation') === relation && attrFirst(toolResult, 'status') === expectedStatus
      && attrFirst(toolResult, 'value') === (records.length === 1 ? records[0] : undefined),
    provenance: toolResults.length === 1 && evidence.length === expectedEvidence.length
      && evidence.every((recordId, index) => recordId === expectedEvidence[index])
      && recordWires.length === records.length && expectedEvidence.every((recordId, index) => {
        const wire = recordWires.find(({ id }) => id === recordId);
        return attrFirst(wire, 'source') === 'description-transfer' && attrFirst(wire, 'source_id') === recordId
          && attrFirst(wire, 'value') === records[index] && attrFirst(wire, 'label') === label && attrFirst(wire, 'relation') === relation;
      }),
    disposition: replies.length === 1 && render.length === 1 && attrValues(render[0], 'input').includes(toolResult?.id)
      && attrFirst(reply, 'source') === toolResult?.id && attrFirst(reply, 'result') === expectedStatus && turn.meta.status === expectedStatus
      && (expectedStatus === 'found' ? turn.reply === records[0] : !records.some((value) => turn.reply.includes(value))),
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
