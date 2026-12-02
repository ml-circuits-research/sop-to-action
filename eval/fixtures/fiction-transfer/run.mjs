import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { attrFirst, attrValues } from '../../../src/core/sop.mjs';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { observeFiction } from './oracle.mjs';

const raw = readFileSync(new URL('./cases.json', import.meta.url), 'utf8');
const cases = JSON.parse(raw);
const selection = cases.map(({ id, prompt }) => ({ id, turns: [prompt] }));
const binding = {
  pool: 'authored-fiction-transfer', manifestDigest: digest(raw), percent: 100,
  sampleSeed: 'fiction-transfer-v1', nlu: 'brainvss',
};
const snapshot = fileURLToPath(new URL('./brainvss.json', import.meta.url));
const installed = fileURLToPath(new URL('../../../', import.meta.url));
const sqlitePath = fileURLToPath(new URL('../../../knowledge/data/browser.sqlite', import.meta.url));
const one = (items) => items.length === 1 ? items[0] : undefined;
const sameSet = (a, b) => a.size === b.size && [...a].every((item) => b.has(item));
const hasEvery = (set, items) => items.every((item) => set.has(item));

function checkPath(circuit, result, plan) {
  const problem = circuit.get(attrFirst(plan, 'problem'));
  const ordered = attrValues(result, 'step');
  if (!problem || ordered.join() !== attrValues(plan, 'step').join()) return { valid: false, distinct: null, dependent: null };
  let state = new Set(attrValues(problem, 'initial'));
  const introduced = new Set();
  const events = new Set();
  let dependency = false;
  for (const [position, id] of ordered.entries()) {
    const step = circuit.get(id), action = circuit.get(attrFirst(step, 'action'));
    const required = attrValues(action, 'requires');
    if (step?.type !== 'plan.state_step' || action?.type !== 'state.action'
      || attrFirst(step, 'plan') !== plan.id || attrFirst(step, 'ordinal') !== String(position + 1)
      || attrFirst(step, 'previous') !== ordered[position - 1]
      || !sameSet(state, new Set(attrValues(step, 'before'))) || !hasEvery(state, required)) {
      return { valid: false, distinct: null, dependent: null };
    }
    if (required.some((fact) => introduced.has(fact))) dependency = true;
    const next = new Set(state);
    for (const fact of attrValues(action, 'removes')) next.delete(fact);
    for (const fact of attrValues(action, 'adds')) {
      if (!state.has(fact)) introduced.add(fact);
      next.add(fact);
    }
    events.add(attrFirst(action, 'event'));
    if (!sameSet(next, new Set(attrValues(step, 'after')))) return { valid: false, distinct: null, dependent: null };
    state = next;
  }
  return {
    valid: hasEvery(state, attrValues(problem, 'target')) && sameSet(state, new Set(attrValues(result, 'final'))),
    distinct: events.size >= 2,
    dependent: dependency,
  };
}

export function inspectFictionTurn(testCase, turn) {
  const { circuit } = turn;
  const reply = one(circuit.byType('chat.reply'));
  const results = circuit.byType('tool.state_result');
  const composition = one(circuit.byType('cnl.compose'));
  const result = circuit.get(attrFirst(composition, 'group'));
  const plan = circuit.get(attrFirst(result, 'plan'));
  const actor = circuit.get(attrFirst(plan, 'binding'));
  const goal = circuit.get(attrFirst(plan, 'goal'));
  const receipt = composition && circuit.get('receipt.' + composition.id);
  const stage = turn.stages.find(({ name }) => name === 'tool_execution');
  const storyFirings = stage.waves.flatMap(({ firings }) => firings).filter(({ type }) => type === 'tool.state_execute');
  const delivered = Boolean(reply && composition && result?.type === 'tool.state_result'
    && attrFirst(result, 'status') === 'state_found' && attrFirst(reply, 'result') === 'state_found'
    && attrFirst(reply, 'text') === turn.reply && attrFirst(reply, 'source') === result.id
    && attrValues(receipt, 'writes').includes(reply.id)
    && storyFirings.some((firing) => attrValues(firing.receipt, 'writes').includes(result.id))
    && plan?.type === 'plan.state_plan' && actor?.type === 'plan.actor_binding'
    && attrFirst(result, 'binding') === actor.id && attrFirst(actor, 'goal') === goal?.id
    && goal?.type === 'plan.artifact_goal' && attrFirst(goal, 'artifact') === 'story');
  const native = storyFirings.length;
  const storyGoals = circuit.byType('plan.artifact_goal').filter((wire) => attrFirst(wire, 'artifact') === 'story').length;
  if (testCase.group === 'control') {
    const factual = testCase.id === 'description-adjacent'
      && ['found', 'missing', 'ambiguous', 'unavailable'].includes(turn.meta.status)
      && circuit.byType('plan.goal').some((wire) => attrFirst(wire, 'relation') === 'description');
    return {
      delivered, native, controlPass: turn.meta.nluStatus === 'ok'
        ? !delivered && native === 0 && results.length === 0 && (factual || turn.meta.status === 'unsupported') : null,
      storyGoals,
    };
  }
  const observations = observeFiction(testCase, turn.reply, delivered);
  if (!delivered) return { delivered, native, storyGoals, observations, trace: null };
  if (observations && !testCase.names.length) observations.namesPresent = null;
  if (observations && !testCase.topic.length) observations.topicMention = null;
  const path = checkPath(circuit, result, plan);
  const parts = attrValues(composition, 'part');
  const inputs = attrValues(composition, 'input').map((id) => circuit.get(id));
  const fragments = inputs.filter((wire) => wire?.type === 'cnl.fragment');
  const source = circuit.get(attrFirst(goal, 'source'));
  const artifactTopic = circuit.get(attrFirst(goal, 'topic_source'));
  const name = circuit.get(attrFirst(goal, 'name_source'));
  const topicText = [attrFirst(goal, 'topic'), attrFirst(name, 'head'), ...attrValues(name, 'dependent')].filter(Boolean).join(' ');
  const topicWords = topicText.match(/[\p{L}\p{N}]+/gu) ?? [];
  return {
    delivered, native, storyGoals, observations,
    trace: {
      sourceRoles: source?.type === 'syntax.clause' && Boolean(artifactTopic)
        && attrFirst(circuit.get('turn.input'), 'text') === testCase.prompt
        && testCase.names.every((label) => topicWords.includes(label))
        && (!testCase.topic.length || testCase.topic.some((topic) => topicText.toLowerCase().includes(topic.toLowerCase()))),
      statePath: path.valid, distinctEvents: path.distinct, stateDependencies: path.dependent,
      actionSequence: parts.map((id) => attrFirst(circuit.get(attrFirst(circuit.get(id), 'action')), 'event')),
      orderedRealization: parts.length > 0 && parts.join() === attrValues(result, 'step').join()
        && parts.every((id, index) => {
          const part = one(fragments.filter((wire) => attrFirst(wire, 'source') === id));
          const template = circuit.get(attrFirst(part, 'template'));
          const action = circuit.get(attrFirst(circuit.get(id), 'action'));
          return attrFirst(part, 'group') === result.id && attrFirst(part, 'position') === String(index + 1)
            && attrFirst(part, 'field.actor') === attrFirst(actor, 'actor')
            && template?.type === 'cnl.fragment_template' && attrFirst(template, 'event') === attrFirst(action, 'event');
        }),
    },
  };
}

export async function recordFictionSyntax() {
  const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), selection);
  try {
    for (const { turns: [text] } of selection) await reader.parse(text);
    reader.save(snapshot, binding);
  } finally {
    await reader.close();
  }
}

export async function runFictionTransfer(runtime = installed) {
  const capture = loadSyntaxSnapshot(snapshot);
  const reader = replaySyntaxReader(capture, selection, binding);
  const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')).href);
  const app = await createSynthesizer({ storage: 'sqlite', sqlitePath, nluReader: reader });
  const rows = [];
  try {
    for (const testCase of cases) {
      const turn = await app.createSession().turn(testCase.prompt, { captureStages: true });
      const inspected = inspectFictionTurn(testCase, turn);
      rows.push({ id: testCase.id, group: testCase.group, reader: turn.meta.nluStatus,
        status: turn.meta.status, reply: turn.reply, ...inspected });
    }
    reader.finish();
  } finally {
    await app.close();
  }
  const count = (rows, predicate) => [rows.filter(predicate).length, rows.length];
  const positives = rows.filter(({ group }) => group !== 'control');
  const delivered = positives.filter((row) => row.delivered);
  const controls = rows.filter(({ group }) => group === 'control');
  const observed = (name) => {
    const measurements = delivered.filter((row) => row.observations?.[name] != null);
    return { yes: measurements.filter((row) => row.observations[name]).length, measured: measurements.length, delivered: delivered.length };
  };
  return {
    corpus: binding.manifestDigest, readerDigest: capture.parseDigest, cases: rows.length,
    readerUnscored: rows.filter(({ reader }) => reader !== 'ok').length,
    delivered: count(positives, (row) => row.delivered),
    byGroup: Object.fromEntries(['rabbit', 'named', 'cross-topic'].map((group) => [group, count(positives.filter((row) => row.group === group), (row) => row.delivered)])),
    controls: count(controls, (row) => row.controlPass),
    controlAbstentions: count(controls, (row) => row.controlPass && row.status === 'unsupported'),
    controlOtherVerifiedAnswers: count(controls, (row) => row.controlPass && row.status !== 'unsupported'),
    provenance: count(delivered, (row) => row.trace.sourceRoles),
    traceWithOrderedDependentEvents: count(delivered, (row) => row.trace.statePath && row.trace.distinctEvents
      && row.trace.stateDependencies && row.trace.orderedRealization),
    distinctActionSequences: new Set(delivered.map(({ trace }) => JSON.stringify(trace.actionSequence))).size,
    briefForm: observed('briefForm'), topicMention: observed('topicMention'), namesPresent: observed('namesPresent'),
    activeProtagonist: observed('activeProtagonist'), distinctEventRoles: observed('distinctEventRoles'),
    explicitCausalLink: observed('explicitCausalLink'), rows,
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [flag, runtime, ...extra] = process.argv.slice(2);
  if (flag === '--record' && runtime === undefined) await recordFictionSyntax();
  else if (extra.length === 0 && (!flag || (flag === '--runtime-dir' && runtime))) {
    console.log(JSON.stringify(await runFictionTransfer(runtime), null, 2));
  } else throw new Error('Usage: node eval/fixtures/fiction-transfer/run.mjs [--record | --runtime-dir DIRECTORY]');
}
