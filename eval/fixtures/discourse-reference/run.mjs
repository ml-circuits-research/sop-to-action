import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { attrFirst } from '../../../src/core/sop.mjs';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { fixtureStore, inspectSemantic, validateFacts } from './factual-evidence.mjs';
import { validateCases } from './validate.mjs';

const { values } = parseArgs({ options: { record: { type: 'boolean' }, factual: { type: 'boolean' }, runtime: { type: 'string' } } });
const root = fileURLToPath(new URL('../../../', import.meta.url));
const runtime = resolve(values.runtime ?? root);
const snapshot = fileURLToPath(new URL(values.factual ? 'factual.brainvss.json' : 'brainvss.json', import.meta.url));
const manifest = readFileSync(new URL(values.factual ? 'factual.json' : 'cases.json', import.meta.url), 'utf8');
const corpus = JSON.parse(manifest);
const rows = values.factual ? corpus.rows : corpus;
const facts = values.factual ? corpus.facts : [];
const lookup = validateFacts(facts, values.factual ? rows : []);

const gold = validateCases(rows);
const selection = rows.map(({ id, turns }) => ({ id, turns }));
const binding = {
  pool: values.factual ? 'authored-factual-discourse-reference' : 'authored-discourse-reference', manifestDigest: digest(manifest), percent: 100,
  sampleSeed: values.factual ? 'factual-discourse-reference-v1' : 'discourse-reference-v1', nlu: 'brainvss',
};
const linked = (circuit, wire, slot) => circuit.get(attrFirst(wire, slot));

function delivered(turn) {
  const replies = turn?.circuit.byType('chat.reply') ?? [];
  return replies.length === 1 ? linked(turn.circuit, replies[0], 'source') : undefined;
}

function passageAttachment(row, turn) {
  const { circuit } = turn;
  const source = delivered(turn);
  const selected = source?.type === 'tool.extract_result' && attrFirst(source, 'status') === 'extract_found'
    ? linked(circuit, source, 'selection') : source?.type === 'tool.edit_result' && attrFirst(source, 'status') === 'changed' ? source : null;
  const passage = linked(circuit, selected, 'passage');
  if (!passage) return null;
  const origin = linked(circuit, passage, 'turn');
  const antecedent = row.targets?.[0];
  const span = antecedent?.mention;
  const matches = row.expected === 'bound' && antecedent.kind === 'text' && span?.turn === row.referring.turn
    && passage.type === 'turn.passage' && origin?.type === 'turn.input' && attrFirst(origin, 'text') === row.turns[span.turn]
    && attrFirst(passage, 'start') === String(span.start) && attrFirst(passage, 'end') === String(span.end)
    && attrFirst(passage, 'text') === span.text;
  return matches ? 'same_turn_source_verified' : 'different_source';
}

function producedArtifact(row, turns) {
  const [artifact] = row.artifacts ?? [];
  if (!artifact) return null;
  const turn = turns[artifact.turn];
  if (!turn) return false;
  const { circuit } = turn;
  const result = delivered(turn);
  const plan = linked(circuit, result, 'plan');
  const goal = linked(circuit, plan, 'goal');
  return result?.type === 'tool.state_result' && attrFirst(result, 'status') === 'state_found'
    && plan?.type === 'plan.state_plan' && goal?.type === 'plan.artifact_goal' && attrFirst(goal, 'artifact') === artifact.kind;
}

function inspectBaseline(row, turns) {
  const response = turns[row.referring.turn];
  // These production traces can attest selected input spans or a delivered
  // artifact, but neither exposes a referring-span-to-antecedent decision.
  return {
    expected: row.expected,
    localCandidates: response?.circuit.byType('sem.reference_candidate')
      .filter(wire => attrFirst(wire, 'origin') === 'prior_mention').length ?? 0,
    status: response?.meta.status ?? 'runtime_error', nlu: response?.meta.nluStatus ?? 'unreported',
    passageAttachment: response ? passageAttachment(row, response) : null,
    priorArtifactDelivered: producedArtifact(row, turns),
  };
}

if (values.record) {
  const { createNluReader } = await import(pathToFileURL(resolve(runtime, 'src/nlu/reader.mjs')).href);
  const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), selection);
  try {
    for (const { turns } of rows) for (const text of turns) await reader.parse(text);
    reader.save(snapshot, binding);
  } finally {
    await reader.close();
  }
} else {
  const reader = replaySyntaxReader(loadSyntaxSnapshot(snapshot), selection, binding);
  const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')).href);
  const app = await createSynthesizer({ ...fixtureStore(facts), nluReader: reader });
  const results = [];
  try {
    for (const row of rows) {
      const session = app.createSession();
      const turns = [];
      for (const text of row.turns) turns.push(await session.turn(text));
      results.push({ id: row.id, ...inspectBaseline(row, turns), ...inspectSemantic(row, turns, facts, lookup.get(row.lookup)) });
    }
    reader.finish();
  } finally {
    await app.close();
  }
  console.log(JSON.stringify({
    binding, gold,
    summary: {
      referenceDecisionsObserved: results.filter(row => row.referent.startsWith('bound_') || row.referent.startsWith('ambiguous_')).length,
      semanticCredit: results.filter(row => row.semanticCredit).length,
      jointCredit: results.filter(row => row.jointCredit).length,
      downstreamVerified: results.filter(row => row.downstream).length,
      exactMentionsObserved: results.filter(row => row.exactMentions > 0).length,
      emptyAbstentions: results.filter(row => row.emptyAbstention).length,
      unobservable: results.filter(row => row.referent === 'unobservable').length,
      resolutionStates: results.flatMap(row => row.resolutionStates).reduce((counts, state) => {
        counts[state] = (counts[state] ?? 0) + 1;
        return counts;
      }, {}),
      localCandidateCases: results.filter(row => row.localCandidates > 0).length,
      localCandidates: results.reduce((total, row) => total + row.localCandidates, 0),
      sourceAttachmentsVerified: results.filter(row => row.passageAttachment === 'same_turn_source_verified').length,
      priorArtifactsDelivered: results.filter(row => row.priorArtifactDelivered).length,
    },
    results,
  }, null, 2));
}
