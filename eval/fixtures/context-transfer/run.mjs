import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Circuit } from '../../../src/core/circuit.mjs';
import { attrFirst, attrValues, parseSop } from '../../../src/core/sop.mjs';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';

const corpus = readFileSync(new URL('./cases.json', import.meta.url), 'utf8');
const { facts, dialogues } = JSON.parse(corpus);
const factsById = new Map(facts.map((fact) => [fact.id, fact]));
const selected = dialogues.map(({ id, turns }) => ({ id, turns: turns.map(({ text }) => text) }));
const binding = {
  pool: 'authored-context-transfer', manifestDigest: digest(corpus), percent: 100,
  sampleSeed: 'context-transfer-v1', nlu: 'brainvss',
};
const snapshot = fileURLToPath(new URL('./brainvss.json', import.meta.url));
const here = fileURLToPath(new URL('../../../', import.meta.url));
const entity = (label) => 'http://www.wikidata.org/entity/fixture-' + encodeURIComponent(label);
const predicate = (relation) => 'http://www.wikidata.org/prop/direct/' + {
  author: 'P50', birthplace: 'P19', capital: 'P36', currency: 'P38',
}[relation];
const evidenceId = (fact) => 'context.' + fact.id;
const unique = (wires) => wires.length === 1 ? wires[0] : undefined;
const comparable = (a, b) => [...a].sort().join('\0') === [...b].sort().join('\0');

function fixtureStore() {
  const circuit = new Circuit();
  const records = [], edges = [], aliases = new Map();
  for (const fact of facts) {
    const { id, label, relation, value } = fact;
    const source = { source: 'context-transfer', source_id: 'fixture:' + id };
    if (relation === 'description') {
      records.push(circuit.makeWire(evidenceId(fact), 'kb.record', { label, relation, value, ...source },
        { label: 'string', value: 'string', source_id: 'string' }));
    } else {
      const subject = entity(label), object = entity(value);
      edges.push(circuit.makeWire(evidenceId(fact), 'kb.edge', {
        subject, predicate: predicate(relation), object, ...source,
      }, { subject: 'string', predicate: 'string', object: 'string', source_id: 'string' }));
      aliases.set(subject, [subject, label, true]);
      aliases.set(object, [object, value, true]);
    }
  }
  return { storage: 'memory', records, edges, aliases: [...aliases.values()] };
}

function expectedFor(gold) {
  if (gold.lookup) {
    const fact = factsById.get(gold.lookup);
    return { label: fact.label, relation: fact.relation, status: 'found', value: fact.value, evidence: [fact] };
  }
  if (gold.missing) return { ...gold.missing, status: 'missing', evidence: [] };
  if (gold.ambiguous) {
    const evidence = gold.ambiguous.map((id) => factsById.get(id));
    return { label: evidence[0].label, relation: evidence[0].relation, status: 'ambiguous', evidence };
  }
  return { status: gold.status, value: gold.reply };
}

function hasWitness(stage, goal, witness) {
  if (!goal) return false;
  const producers = new Map();
  for (const { firings } of stage.waves) for (const firing of firings) {
    for (const activation of firing.evidence ?? []) for (const wire of activation.produced) {
      producers.set(wire.id, activation.witnesses);
    }
  }
  const pending = [goal.id];
  const seen = new Set();
  while (pending.length) {
    const id = pending.pop();
    if (id === witness.id) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    pending.push(...(producers.get(id) ?? []));
  }
  return false;
}

function inheritsFocus(stage, goal, focus, previous, from) {
  return Boolean(previous?.resultId && previous.checked && focus && attrFirst(focus, 'turn') === String(from)
    && attrFirst(focus, 'entity') === previous.label && attrFirst(focus, 'relation') === previous.relation
    && attrFirst(focus, 'result_id') === previous.resultId && hasWitness(stage, goal, focus));
}

function inspect(gold, turn, history, position) {
  const { label, relation, status, value, evidence } = expectedFor(gold);
  const result = { expectedStatus: status, actualStatus: turn.meta.status, reader: turn.meta.nluStatus,
    mode: gold.from ? 'continuation' : label ? 'explicit' : 'control' };
  if (turn.meta.nluStatus !== 'ok') return { ...result, matched: null };
  const stages = new Map(turn.stages.map((stage) => [stage.name, stage]));
  const [groundingStage, refineStage, invokeStage, workStage, replyStage, speakStage] = [
    'syntax_to_plan', 'plan_refinement', 'plan_to_tool', 'tool_execution', 'result_to_reply', 'realization',
  ].map((name) => stages.get(name));
  const wiresOf = (stage, type) => parseSop(stage.output).filter((wire) => wire.type === type);
  const goals = wiresOf(groundingStage, 'plan.goal');
  const steps = wiresOf(refineStage, 'plan.step');
  const calls = [...wiresOf(invokeStage, 'tool.lookup'), ...wiresOf(invokeStage, 'tool.graph_lookup')];
  const results = wiresOf(workStage, 'tool.result');
  const replies = wiresOf(speakStage, 'chat.reply');
  const reply = unique(replies);
  const focus = wiresOf(replyStage, 'session.focus');
  const incoming = parseSop(groundingStage.input).filter((wire) => wire.type === 'session.focus');
  const checks = {
    disposition: replies.length === 1 && result.actualStatus === status && attrFirst(reply, 'result') === status,
  };
  if (!history.at(-1)?.mayCarry) checks.noStaleFocus = incoming.length === 0;
  if (!label) {
    checks.emptyLookup = goals.length === 0 && steps.length === 0 && calls.length === 0 && results.length === 0;
    checks.explicitReply = value === undefined || turn.reply === value;
    checks.noExport = focus.length === 0;
    return { ...result, matched: Object.values(checks).every(Boolean), checks, incomingFocus: incoming.length, exportedFocus: focus.length };
  }

  const goal = unique(goals), step = unique(steps), call = unique(calls), observed = unique(results);
  const property = relation !== 'description';
  const expectedType = property ? 'tool.graph_lookup' : 'tool.lookup';
  const source = turn.circuit.get(attrFirst(reply, 'source'));
  const actualEvidence = attrValues(observed, 'evidence');
  const outputEvidence = parseSop(workStage.output).filter(({ type }) => type === 'kb.record' || type === 'kb.edge');
  const receipt = call && turn.circuit.get('receipt.' + call.id);
  const clause = goal && turn.circuit.get(attrFirst(goal, 'source'));
  checks.grounding = Boolean(clause?.type === 'syntax.clause' && attrFirst(goal, 'label') === label && attrFirst(goal, 'relation') === relation);
  checks.lookupPath = Boolean(goal && step && call && observed
    && attrFirst(step, 'goal') === goal.id && attrFirst(step, 'label') === label && attrFirst(step, 'relation') === relation
    && call.type === expectedType && (!property || attrFirst(step, 'predicate') === predicate(relation))
    && attrFirst(call, 'input') === step.id && attrFirst(observed, 'step') === step.id
    && attrFirst(observed, 'label') === label && attrFirst(observed, 'relation') === relation
    && attrFirst(observed, 'status') === status && attrFirst(observed, 'value') === value
    && attrFirst(observed, 'term') === (property && value !== undefined ? entity(value) : undefined)
    && receipt?.type === 'exec.receipt' && attrValues(receipt, 'writes').includes(observed.id));
  checks.evidence = Boolean(observed && comparable(actualEvidence, evidence.map(evidenceId))
    && comparable(outputEvidence.map(({ id }) => id), evidence.map(evidenceId))
    && evidence.every((fact) => {
      const wire = outputEvidence.find(({ id }) => id === evidenceId(fact));
      return attrFirst(wire, 'source') === 'context-transfer' && attrFirst(wire, 'source_id') === 'fixture:' + fact.id
        && attrValues(receipt, 'writes').includes(wire.id)
        && (property ? attrFirst(wire, 'subject') === entity(label) && attrFirst(wire, 'object') === entity(fact.value)
          && attrFirst(wire, 'predicate') === predicate(relation)
          : attrFirst(wire, 'label') === label && attrFirst(wire, 'value') === fact.value && attrFirst(wire, 'relation') === relation);
    }));
  checks.renderedEvidence = Boolean(observed && (property && status === 'found'
    ? source?.type === 'cnl.property_statement' && attrFirst(source, 'result') === observed.id
      && attrFirst(source, 'attribute') === relation && attrFirst(source, 'entity') === label && attrFirst(source, 'value') === value
      && turn.reply === `The ${relation} of ${label} is ${value}.`
    : source?.id === observed.id && (value === undefined || turn.reply === value)));
  if (gold.from) checks.continuation = inheritsFocus(groundingStage, goal, unique(incoming), history[gold.from - 1], gold.from);
  else checks.explicitPriority = !incoming.some((wire) => hasWitness(groundingStage, goal, wire));
  if (status !== 'found') checks.noExport = focus.length === 0;
  const exported = unique(focus);
  const focusMatch = status === 'found' && Boolean(exported && observed && attrFirst(exported, 'turn') === String(position)
    && attrFirst(exported, 'entity') === label && attrFirst(exported, 'relation') === relation
    && attrFirst(exported, 'result_id') === observed.id);
  const matched = Object.values(checks).every(Boolean);
  return { ...result, checks, matched, incomingFocus: incoming.length, exportedFocus: focus.length, focusMatch,
    verified: { label, relation, resultId: observed?.id, checked: matched && status === 'found',
      mayCarry: status === 'found' && turn.meta.status === 'found' } };
}

export async function recordContextSyntax() {
  const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), selected);
  try {
    for (const { turns } of selected) for (const text of turns) await reader.parse(text);
    reader.save(snapshot, binding);
  } finally {
    await reader.close();
  }
}

export async function runContextTransfer(runtimeDir = here) {
  const reader = replaySyntaxReader(loadSyntaxSnapshot(snapshot), selected, binding);
  const { createSynthesizer } = await import(pathToFileURL(resolve(runtimeDir, 'src/index.mjs')).href);
  const runtime = await createSynthesizer({ ...fixtureStore(), nluReader: reader });
  const rows = [];
  try {
    for (const dialogue of dialogues) {
      const session = runtime.createSession();
      const history = [];
      for (const [index, gold] of dialogue.turns.entries()) {
        const turn = await session.turn(gold.text, { captureStages: true });
        const { verified, ...row } = inspect(gold, turn, history, index + 1);
        history.push(verified);
        rows.push({ dialogue: dialogue.id, turn: index + 1, ...row });
      }
    }
    reader.finish();
  } finally {
    await runtime.close();
  }
  const tally = (mode) => {
    const group = rows.filter((row) => row.mode === mode);
    return [group.filter((row) => row.matched === true).length, group.length];
  };
  return {
    corpus: binding.manifestDigest, conversations: dialogues.length, turns: rows.length,
    readerUnscored: rows.filter(({ matched }) => matched === null).length,
    verifiedFocusExports: [rows.filter(({ focusMatch, matched }) => focusMatch && matched).length,
      rows.filter(({ matched, expectedStatus, mode }) => matched && expectedStatus === 'found' && mode !== 'control').length],
    explicit: tally('explicit'), continuation: tally('continuation'), control: tally('control'), rows,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [flag, path, ...rest] = process.argv.slice(2);
  if (flag === '--record' && !path) await recordContextSyntax();
  else if ((!flag || flag === '--runtime-dir' && path) && !rest.length) {
    console.log(JSON.stringify(await runContextTransfer(path), null, 2));
  } else {
    throw new Error('Usage: node eval/fixtures/context-transfer/run.mjs [--record | --runtime-dir DIRECTORY]');
  }
}
