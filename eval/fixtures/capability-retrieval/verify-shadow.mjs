// This runner compares frozen hybrid ranks with unmodified public inference.
// Shortlists filter observations after execution and never authorize a call.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { attrFirst, attrValues, parseSop } from '../../../src/core/sop.mjs';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { assessCapabilityRankings } from './assess.mjs';

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const raw = read('./cases.json'), roleText = read('./bound-roles.json');
const panel = JSON.parse(raw), roles = JSON.parse(roleText);
const selected = panel.map(({ id, prompt }) => ({ id, turns: [prompt] }));
const binding = {
  pool: 'authored-capability-retrieval', manifestDigest: digest(raw), percent: 100,
  sampleSeed: 'capability-retrieval-shadow-v1', nlu: 'brainvss',
};
const snapshotPath = fileURLToPath(new URL('./brainvss.json', import.meta.url));
const portable = fileURLToPath(new URL('../../../knowledge/data/browser.sqlite', import.meta.url));
const installed = fileURLToPath(new URL('../../../', import.meta.url));
assert.deepEqual(Object.keys(roles).sort(), panel.filter(({ executable }) => executable).map(({ id }) => id).sort());
const goalTypes = {
  'plan.arithmetic_goal': 'arithmetic', 'plan.sequence_goal': 'sequence',
  'plan.extract_goal': 'extract', 'plan.text_goal': 'literal_transform',
};
const nativeTypes = {
  'tool.arithmetic': 'arithmetic', 'tool.sequence': 'sequence', 'tool.text_transform': 'literal_transform',
  'tool.segment_extract': 'extract', 'tool.select_extract': 'extract', 'tool.join_extract': 'extract',
};
const foundStatuses = new Set(['found', 'sequence_difference', 'sequence_percentage', 'sequence_linear',
  'sequence_quadratic', 'sequence_observed', 'extract_found']);
const missingStatuses = new Set(['missing', 'incomplete', 'sequence_missing_data', 'extract_empty']);
const distinct = (items) => [...new Set(items)];
const wikidata = 'http://www.wikidata.org/prop/direct/';
const unique = (wires) => wires.length === 1 ? wires[0] : undefined;

function family(goal) {
  if (goal?.type !== 'plan.goal') return goalTypes[goal?.type];
  if (attrFirst(goal, 'right_label') !== undefined) return 'compare';
  return attrFirst(goal, 'property_source') === undefined ? 'description' : 'property';
}

function arithmeticTree(circuit, id, depth = 0) {
  const node = circuit.get(id);
  if (node?.type !== 'plan.arithmetic_node' || depth > 20) return null;
  const operation = attrFirst(node, 'op');
  if (operation === 'literal') return attrFirst(node, 'literal');
  return [operation, arithmeticTree(circuit, attrFirst(node, 'left'), depth + 1),
    arithmeticTree(circuit, attrFirst(node, 'right'), depth + 1)];
}

function argumentsMatch(circuit, goal, gold, kind, prompt) {
  const attr = (key) => attrFirst(goal, key);
  if (gold.labels) return gold.labels.includes(attr('label')) && attr('relation') === gold.relation
    && (!gold.right || gold.right.includes(attr('right_label')));
  if (kind === 'arithmetic') return JSON.stringify(arithmeticTree(circuit, attr('root'))) === JSON.stringify(gold.ast);
  if (kind === 'sequence') return attr('operation') === gold.operation && attr('start') === gold.start
    && attr('position') === gold.position && prompt.includes(gold.source);
  if (kind === 'extract') return attr('mode') === gold.mode && attr('limit') === gold.limit
    && attrFirst(circuit.get(attr('passage')), 'text') === gold.source;
  return attr('mode') === gold.mode && attr('text') === gold.source && attr('argument') === gold.argument;
}

function toolCall(circuit, firing) {
  if (nativeTypes[firing.type]) return nativeTypes[firing.type];
  if (!['tool.lookup', 'tool.graph_lookup'].includes(firing.type)) return undefined;
  const step = circuit.get(firing.inputs[0]);
  return family(circuit.get(attrFirst(step, 'goal')));
}

function executedArithmeticTree(circuit, value, depth = 0) {
  const node = circuit.get(attrFirst(value, 'source'));
  if (node?.type !== 'tool.arithmetic' || depth > 20) return null;
  const operation = attrFirst(node, 'op');
  if (operation === 'literal') return attrFirst(node, 'literal');
  return [operation, ...attrValues(node, 'input').map((id) =>
    executedArithmeticTree(circuit, circuit.get(id), depth + 1))];
}

function invocationMatches(circuit, firing, capability, gold, goal, prompt) {
  const inputs = firing.inputs.map((id) => circuit.get(id));
  if (gold.predicate) return attrFirst(inputs[0], 'predicate') === wikidata + gold.predicate;
  if (capability === 'sequence') {
    const sequenced = unique(circuit.byType('tool.sequence_result'));
    const start = attrFirst(sequenced, 'span_start'), end = attrFirst(sequenced, 'span_end');
    return attrFirst(inputs[0], 'goal') === goal.id && argumentsMatch(circuit, inputs[0], gold, capability, prompt)
      && (start === undefined && end === undefined || attrFirst(inputs[1], 'text')?.slice(Number(start), Number(end)) === gold.source);
  }
  if (capability === 'literal_transform') return attrFirst(inputs[0], 'goal') === goal.id
    && argumentsMatch(circuit, inputs[0], gold, capability, prompt);
  if (capability === 'extract') return inputs.some((wire) => wire?.type === 'turn.passage' && attrFirst(wire, 'text') === gold.source);
  if (capability === 'arithmetic') {
    const root = unique(circuit.byType('tool.arithmetic_value').filter((wire) => attrFirst(wire, 'root') === 'true'));
    return JSON.stringify(executedArithmeticTree(circuit, root)) === JSON.stringify(gold.ast);
  }
  return true;
}

function verifiedAnswer(kind, gold, turn) {
  const circuit = turn.circuit;
  const reply = unique(circuit.byType('chat.reply'));
  const source = circuit.get(attrFirst(reply, 'source'));
  if (kind === 'property' && gold.answers) {
    const result = circuit.get(attrFirst(source, 'result'));
    const value = attrFirst(result, 'value');
    const evidence = attrValues(result, 'evidence').map((id) => circuit.get(id));
    return source?.type === 'cnl.property_statement' && evidence.length > 0
      && evidence.every((wire) => wire?.type === 'kb.edge' && attrFirst(wire, 'predicate') === wikidata + gold.predicate
        && attrFirst(wire, 'object') === attrFirst(result, 'term'))
      && gold.answers.includes(value) && turn.reply.includes(value);
  }
  if (kind === 'sequence') return source?.type === 'tool.sequence_result'
    && attrFirst(source, gold.answerField) === gold.answer && turn.reply.includes(gold.answer);
  if (kind === 'arithmetic' || kind === 'literal_transform') return turn.reply === gold.answer;
  return null;
}

function observe(testCase, turn, ranks) {
  const stages = new Map(turn.stages.map((stage) => [stage.name, stage]));
  const goals = parseSop(stages.get('syntax_to_plan').output).filter(family);
  const goal = unique(goals);
  const gold = roles[testCase.id];
  const operation = testCase.executable ? testCase.gold[0] : undefined;
  const circuit = turn.circuit;
  const candidate = family(goal);
  const grounded = Boolean(gold && candidate === operation && argumentsMatch(circuit, goal, gold, candidate, testCase.prompt));
  const workers = stages.get('tool_execution').waves.flatMap(({ firings }) => firings);
  const firings = workers.flatMap((firing) => {
    const capability = toolCall(circuit, firing);
    if (!capability) return [];
    const correct = grounded && capability === operation
      && invocationMatches(circuit, firing, capability, gold, goal, testCase.prompt);
    return [{ capability, correct }];
  });
  const verifiedBinding = grounded && firings.some(({ correct }) => correct) && firings.every(({ correct }) => correct);
  const { status, nluStatus } = turn.meta;
  const found = verifiedBinding && foundStatuses.has(status);
  const missing = verifiedBinding && missingStatuses.has(status);
  const ambiguous = verifiedBinding && status === 'ambiguous';
  const answer = found ? verifiedAnswer(operation, gold, turn) : null;
  return {
    id: testCase.id, expected: testCase.gold, executable: testCase.executable, reader: nluStatus, status,
    catalogGoals: distinct(goals.map(family)), grounded, verifiedBinding, found, missing, ambiguous, answer,
    firings, top1: ranks.ranks.slice(0, 1).map(({ id }) => id), top3: ranks.ranks.slice(0, 3).map(({ id }) => id),
    gated: ranks.accepted === null ? [] : [ranks.accepted],
  };
}

function totals(rows, shortlist) {
  const keeps = (row, capability) => !shortlist || row[shortlist].includes(capability);
  const retained = (row) => keeps(row, row.expected[0]);
  const count = (predicate) => rows.filter(predicate).length;
  const wrong = rows.flatMap((row) => row.firings.filter((firing) => !firing.correct).map((firing) => ({ row, firing })));
  const allowed = wrong.filter(({ row, firing }) => keeps(row, firing.capability));
  return {
    verifiedGrounding: count((row) => row.grounded && retained(row)),
    verifiedBinding: count((row) => row.verifiedBinding && retained(row)),
    found: count((row) => row.found && retained(row)),
    missing: count((row) => row.missing && retained(row)),
    incomplete: count((row) => row.missing && row.status === 'incomplete' && retained(row)),
    ambiguous: count((row) => row.ambiguous && retained(row)),
    correctAnswers: count((row) => row.answer === true && retained(row)),
    incorrectAnswers: count((row) => row.answer === false && retained(row)),
    foundUnscored: count((row) => row.found && row.answer === null && retained(row)),
    wrongFiringsRetained: allowed.length,
    wrongCasesRetained: distinct(allowed.map(({ row }) => row.id)).length,
    wrongFiringsAvoided: wrong.length - allowed.length,
    wrongFiringsIntroduced: 0,
  };
}

export async function verifyShadow(rankingPath, sqlitePath = portable, runtime = installed) {
  if (!existsSync(sqlitePath)) throw new Error('Install the portable SQLite pack or specify its path');
  const rankText = readFileSync(rankingPath, 'utf8');
  const { methods } = assessCapabilityRankings(JSON.parse(rankText));
  if (!methods.hybrid) throw new Error('Expected frozen hybrid rankings');
  const captured = loadSyntaxSnapshot(snapshotPath);
  const reader = replaySyntaxReader(captured, selected, binding);
  const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')).href);
  const app = await createSynthesizer({ storage: 'sqlite', sqlitePath, nluReader: reader });
  let rows;
  try {
    rows = [];
    for (let i = 0; i < panel.length; ++i) {
      const testCase = panel[i], ranks = methods.hybrid.rows[i];
      const turn = await app.createSession().turn(testCase.prompt, { captureStages: true });
      rows.push(observe(testCase, turn, ranks));
    }
    reader.finish();
  } finally {
    await app.close();
  }
  const sums = Object.fromEntries(['normal', 'top1', 'top3', 'gated'].map((mode) =>
    [mode, totals(rows, mode === 'normal' ? null : mode)]));
  const byCapability = Object.fromEntries(distinct(panel.filter(({ executable }) => executable).map(({ gold }) => gold[0]))
    .map((kind) => {
      const eligible = rows.filter(({ executable, expected }) => executable && expected[0] === kind);
      return [kind, { expected: eligible.length, ...totals(eligible, null) }];
    }));
  return {
    panel: binding.manifestDigest, roles: digest(roleText), reader: captured.parseDigest,
    rankings: digest(rankText), cases: rows.length, expectedExecutable: rows.filter(({ executable }) => executable).length,
    databaseBytes: statSync(sqlitePath).size, byCapability,
    readerUnscored: rows.filter(({ reader }) => reader !== 'ok').length,
    statuses: Object.fromEntries(distinct(rows.map(({ status }) => status)).map((status) =>
      [status, rows.filter((row) => row.status === status).length])),
    ...sums, rows,
  };
}

async function recordSyntax() {
  const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), selected);
  try {
    for (const { turns: [prompt] } of selected) await reader.parse(prompt);
    reader.save(snapshotPath, binding);
  } finally {
    await reader.close();
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [, , rankings, ...rest] = process.argv;
  const usage = 'Usage: node eval/fixtures/capability-retrieval/verify-shadow.mjs --record | RANKINGS.json [BROWSER.sqlite] [--runtime-dir DIRECTORY]';
  if (rankings === '--record' && !rest.length) await recordSyntax();
  else {
    if (!rankings || rankings.startsWith('--')) throw new Error(usage);
    const sqlite = rest[0] && !rest[0].startsWith('--') ? rest.shift() : undefined;
    if (rest.length && (rest.length !== 2 || rest[0] !== '--runtime-dir' || !rest[1])) throw new Error(usage);
    console.log(JSON.stringify(await verifyShadow(rankings, sqlite, rest[1]), null, 2));
  }
}
