import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Circuit } from '../../../src/core/circuit.mjs';
import { attrFirst, attrValues, parseSop } from '../../../src/core/sop.mjs';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';

const raw = readFileSync(new URL('./cases.json', import.meta.url), 'utf8');
const cases = JSON.parse(raw);
const selection = cases.map(({ id, prompt }) => ({ id, turns: [prompt] }));
const binding = {
  pool: 'authored-property-request-transfer', manifestDigest: digest(raw), percent: 100,
  sampleSeed: 'property-request-transfer-v1', nlu: 'brainvss',
};
const snapshot = fileURLToPath(new URL('./brainvss.json', import.meta.url));
const installed = fileURLToPath(new URL('../../../', import.meta.url));
const namespace = 'http://www.wikidata.org/entity/';
const entity = (label) => namespace + 'fixture-' + encodeURIComponent(label);
const predicates = { author: 'P50', birthplace: 'P19', capital: 'P36', country: 'P17', currency: 'P38' };
const predicate = (relation) => 'http://www.wikidata.org/prop/direct/' + predicates[relation];
const unique = (wires) => wires.length === 1 ? wires[0] : undefined;
const lower = (wire, slot) => attrFirst(wire, slot)?.toLowerCase();

function controlledGraph() {
  const edges = [], aliases = new Map();
  const circuit = new Circuit();
  const term = (label) => {
    const iri = entity(label);
    aliases.set(iri, [iri, label, true]);
    return iri;
  };
  const addEdge = (id, label, relation, value) => edges.push(circuit.makeWire(id, 'kb.edge', {
    subject: term(label), predicate: predicate(relation), object: term(value),
    source: 'property-request-transfer', source_id: 'fixture:' + id,
  }, { subject: 'string', predicate: 'string', object: 'string', source_id: 'string' }));
  for (const { id, label, relation, values } of cases.filter(({ label }) => label)) {
    values.forEach((value, i) => addEdge(`fact.${id}.${i + 1}`, label, relation, value));
    addEdge(`decoy.${id}.relation`, label, relation === 'currency' ? 'capital' : 'currency', 'Unrelated fixture value');
    addEdge(`decoy.${id}.subject`, label + ' annex', relation, 'Wrong entity fixture value');
  }
  return { storage: 'memory', edges, aliases: [...aliases.values()] };
}

function roles(gold, goal, circuit) {
  if (!goal) return false;
  const clause = circuit.get(attrFirst(goal, 'source'));
  const ownership = circuit.get(attrFirst(goal, 'property_source'));
  const property = circuit.get(attrFirst(ownership, 'from'));
  const referent = circuit.get(attrFirst(ownership, 'to'));
  const referentText = [...attrValues(referent, 'dependent'), attrFirst(referent, 'head')].join(' ');
  const beneficiary = /\b(me|us)\b/iu.exec(gold.prompt)?.[1].toLowerCase();
  const ports = attrValues(clause, 'complement');
  const modal = gold.family === 'modal';
  return clause?.type === 'syntax.clause' && attrFirst(clause, 'form') === (modal ? 'interrogative' : 'imperative')
    && attrValues(clause, 'negation').length === 0
    && (modal ? lower(circuit.get(attrFirst(clause, 'subject')), 'head') === 'you' : attrValues(clause, 'subject').length === 0)
    && ports.length === (beneficiary ? 2 : 1)
    && (!beneficiary || lower(circuit.get(ports[0]), 'head') === beneficiary)
    && ownership?.type === 'syntax.relation' && lower(ownership, 'marker') === 'of'
    && property?.type === 'syntax.nominal' && lower(property, 'head') === gold.relation && ports.at(-1) === property.id
    && referent?.type === 'syntax.nominal' && referentText === gold.label;
}

function inspect(gold, turn) {
  const { id, family, label, relation, values } = gold;
  const summary = { id, family, reader: turn.meta.nluStatus, actualStatus: turn.meta.status };
  if (summary.reader !== 'ok') return { ...summary, matched: null };
  const byStage = new Map(turn.stages.map((stage) => [stage.name, parseSop(stage.output)]));
  const wires = (stage, type) => byStage.get(stage).filter((wire) => wire.type === type);
  const goals = wires('syntax_to_plan', 'plan.goal');
  const steps = wires('plan_refinement', 'plan.step');
  const calls = (byStage.get('plan_to_tool') ?? []).filter(({ type }) => ['tool.lookup', 'tool.graph_lookup'].includes(type));
  const results = wires('tool_execution', 'tool.result');
  const replies = wires('realization', 'chat.reply');
  const reply = unique(replies);
  const goal = unique(goals), step = unique(steps), call = unique(calls), result = unique(results);
  if (!label) {
    const checks = {
      noPropertyGoal: goals.length === 0,
      noPropertyExecution: steps.length === 0 && calls.length === 0 && results.length === 0,
      unsupported: Boolean(reply && turn.meta.status === 'unsupported' && attrFirst(reply, 'result') === 'unsupported'),
    };
    return { ...summary, goals: goals.length, matched: Object.values(checks).every(Boolean), checks };
  }
  const status = !values.length ? 'missing' : values.length === 1 ? 'found' : 'ambiguous';
  const value = status === 'found' ? values[0] : undefined;
  const expectedEvidence = values.map((_, i) => `fact.${id}.${i + 1}`).sort();
  const actualEvidence = attrValues(result, 'evidence').sort();
  const edges = wires('tool_execution', 'kb.edge');
  const receipt = call && turn.circuit.get('receipt.' + call.id);
  const writes = attrValues(receipt, 'writes');
  const source = turn.circuit.get(attrFirst(reply, 'source'));
  const checks = {
    grounding: Boolean(goal && attrFirst(goal, 'label') === label && attrFirst(goal, 'relation') === relation),
    roles: roles(gold, goal, turn.circuit),
    binding: Boolean(goal && step && call?.type === 'tool.graph_lookup' && result
      && attrFirst(step, 'goal') === goal.id && attrFirst(step, 'relation') === relation && attrFirst(step, 'label') === label
      && attrFirst(step, 'predicate') === predicate(relation) && attrFirst(step, 'subject_namespace') === namespace
      && attrFirst(call, 'input') === step.id && attrFirst(result, 'step') === step.id
      && attrFirst(result, 'relation') === relation && attrFirst(result, 'label') === label
      && attrFirst(result, 'status') === status && attrFirst(result, 'value') === value
      && attrFirst(result, 'term') === (value === undefined ? undefined : entity(value))
      && receipt?.type === 'exec.receipt' && writes.includes(result.id)),
    provenance: Boolean(result && edges.length === expectedEvidence.length && actualEvidence.length === expectedEvidence.length
      && expectedEvidence.every((recordId, index) => {
        const edge = edges.find((wire) => wire.id === recordId);
        return actualEvidence[index] === recordId && writes.includes(recordId)
          && attrFirst(edge, 'source') === 'property-request-transfer' && attrFirst(edge, 'source_id') === 'fixture:' + recordId
          && attrFirst(edge, 'subject') === entity(label) && attrFirst(edge, 'predicate') === predicate(relation)
          && attrFirst(edge, 'object') === entity(values[index]);
      })),
    disposition: Boolean(reply && result && attrFirst(reply, 'result') === status && turn.meta.status === status
      && (status === 'found' ? source?.type === 'cnl.property_statement' && attrFirst(source, 'result') === result.id
        && attrFirst(source, 'attribute') === relation && attrFirst(source, 'entity') === label && attrFirst(source, 'value') === value
        && turn.reply === `The ${relation} of ${label} is ${value}.`
        : source?.id === result.id && !values.some((candidate) => turn.reply.includes(candidate)))),
  };
  return { ...summary, goals: goals.length, expectedStatus: status, matched: Object.values(checks).every(Boolean), checks };
}

export async function recordPropertySyntax() {
  const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), selection);
  try {
    for (const { turns: [text] } of selection) await reader.parse(text);
    reader.save(snapshot, binding);
  } finally {
    await reader.close();
  }
}

export async function runPropertyTransfer(runtime = installed) {
  const capture = loadSyntaxSnapshot(snapshot);
  const reader = replaySyntaxReader(capture, selection, binding);
  const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')).href);
  const app = await createSynthesizer({ ...controlledGraph(), nluReader: reader });
  const rows = [];
  try {
    for (const gold of cases) rows.push(inspect(gold, await app.createSession().turn(gold.prompt, { captureStages: true })));
    reader.finish();
  } finally {
    await app.close();
  }
  const score = (filter) => {
    const group = rows.filter(filter);
    return [group.filter((row) => row.matched === true).length, group.length];
  };
  return {
    corpus: binding.manifestDigest, snapshot: capture.parseDigest, cases: rows.length,
    readerUnscored: rows.filter(({ matched }) => matched === null).length,
    requests: score(({ family }) => family !== 'control'), controls: score(({ family }) => family === 'control'),
    byFamily: Object.fromEntries(['direct', 'dative', 'modal'].map((family) => [family, score((row) => row.family === family)])),
    rows,
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [flag, runtime, ...extra] = process.argv.slice(2);
  if (flag === '--record' && runtime === undefined) await recordPropertySyntax();
  else if (extra.length === 0 && (!flag || (flag === '--runtime-dir' && runtime))) {
    console.log(JSON.stringify(await runPropertyTransfer(runtime), null, 2));
  } else throw new Error('Usage: node eval/fixtures/property-request-transfer/run.mjs [--record | --runtime-dir DIRECTORY]');
}
