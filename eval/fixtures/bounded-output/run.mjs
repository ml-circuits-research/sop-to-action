import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { attrFirst } from '../../../src/core/sop.mjs';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { outputEvidence, sentenceCount, subjectPresent } from './oracle.mjs';
import { selectBoundedWriting } from './selection.mjs';

const raw = readFileSync(new URL('./cases.json', import.meta.url), 'utf8');
const installed = fileURLToPath(new URL('../../../', import.meta.url));
const ignored = resolve(installed, '.cache/bounded-output');
const sqlitePath = resolve(installed, 'knowledge/data/browser.sqlite');

function input(external) {
  const selected = external ? selectBoundedWriting() : null;
  const rows = selected ? selected.rows.map((row) => ({
    ...row, group: row.maximum ? 'maximum' : 'exact', topic: [], names: [],
  })) : JSON.parse(raw);
  return {
    external, rows, selection: rows.map(({ id, prompt }) => ({ id, turns: [prompt] })),
    counts: selected?.stats,
    snapshot: external ? resolve(ignored, 'brainvss.json') : fileURLToPath(new URL('./brainvss.json', import.meta.url)),
    binding: {
      pool: external ? 'wildchat-bounded-writing' : 'authored-bounded-output',
      manifestDigest: selected?.stats.manifestDigest ?? digest(raw), percent: 100,
      sampleSeed: selected?.stats.seed ?? 'bounded-output-v1', nlu: 'brainvss',
    },
  };
}

function inspect({ group, count, unboundedStoryAllowed, topic, names }, turn, external) {
  const { circuit } = turn;
  const status = turn.meta.status;
  const bounds = circuit.byType('plan.output_bound');
  const bound = bounds.length === 1 ? bounds[0] : null;
  const goal = circuit.get(attrFirst(bound, 'goal'));
  const compose = circuit.byType('cnl.bounded_compose').find((wire) => attrFirst(wire, 'bound') === bound?.id);
  const stateResults = circuit.byType('tool.state_result');
  const base = { status, boundObserved: bounds.length > 0, reader: turn.meta.nluStatus };
  if (group === 'control') {
    return { ...base, successful: false, falseActivation: bounds.length > 0 || Boolean(compose)
      || (!unboundedStoryAllowed && stateResults.length > 0) };
  }
  const min = Number(attrFirst(bound, 'min')), max = Number(attrFirst(bound, 'max'));
  const correctBound = Boolean(bound && goal?.type === 'plan.artifact_goal'
    && (external || attrFirst(goal, 'artifact') === 'story')
    && attrFirst(bound, 'unit') === 'sentence' && max === count && (group === 'exact' ? min === count : min <= max)
    && circuit.get(attrFirst(bound, 'source'))?.type === 'syntax.nominal');
  const evidence = compose ? outputEvidence(turn, compose) : null;
  const actualCount = status === 'state_found' && compose ? sentenceCount(turn.reply) : null;
  const countMatches = actualCount === null ? null : group === 'exact' ? actualCount === count : actualCount <= count;
  const subject = actualCount === null ? null : subjectPresent({ topic, names }, turn.reply);
  const reply = circuit.byType('chat.reply')[0];
  const unsupportedSource = circuit.get(attrFirst(reply, 'source'));
  const verifiedUnplanned = status === 'unplanned_bound' && correctBound && unsupportedSource?.type === 'cnl.unplanned_bound'
    && attrFirst(unsupportedSource, 'bound') === bound.id && attrFirst(unsupportedSource, 'goal') === goal.id
    && !stateResults.some((wire) => attrFirst(wire, 'status') === 'state_found');
  return {
    ...base, correctBound, actualCount, countMatches, subject, evidence,
    successful: status === 'state_found' && correctBound && countMatches === true
      && subject !== false && evidence?.verified === true && evidence.completeEvents === true,
    verifiedInfeasible: status === 'count_infeasible' && correctBound && evidence?.verified === true && evidence.impossible === true,
    verifiedUnplanned: Boolean(verifiedUnplanned),
  };
}

export async function recordBoundedSyntax(cohort) {
  if (!cohort.rows.length) return;
  const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), cohort.selection);
  try {
    for (const { turns: [text] } of cohort.selection) await reader.parse(text);
    reader.save(cohort.snapshot, cohort.binding);
  } finally {
    await reader.close();
  }
}

export async function runBoundedOutput(runtime = installed, external = false) {
  const cohort = input(external);
  const captured = loadSyntaxSnapshot(cohort.snapshot);
  const reader = replaySyntaxReader(captured, cohort.selection, cohort.binding);
  const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')).href);
  const app = await createSynthesizer({ storage: 'sqlite', sqlitePath, nluReader: reader });
  const rows = [];
  try {
    for (const testCase of cohort.rows) {
      const turn = await app.createSession().turn(testCase.prompt, { captureStages: true });
      const scored = inspect(testCase, turn, external);
      rows.push({ id: testCase.id, group: testCase.group, requested: testCase.count,
        ...(external ? { fictionWord: testCase.fictionWord } : { reply: turn.reply }), ...scored });
    }
    reader.finish();
  } finally {
    await app.close();
  }
  const grouped = (filter) => {
    const group = rows.filter(filter);
    return {
      cases: group.length, correctBound: group.filter(({ correctBound }) => correctBound).length,
      successful: group.filter(({ successful }) => successful).length,
      unsupported: group.filter(({ status }) => status === 'unsupported').length,
      unplannedBound: group.filter(({ status }) => status === 'unplanned_bound').length,
      countInfeasible: group.filter(({ status }) => status === 'count_infeasible').length,
      verifiedUnplanned: group.filter((row) => row.verifiedUnplanned).length,
      verifiedInfeasible: group.filter((row) => row.verifiedInfeasible).length,
      falseActivations: group.filter(({ falseActivation }) => falseActivation).length,
    };
  };
  return {
    corpus: cohort.binding.manifestDigest, readerDigest: captured.parseDigest, selection: cohort.counts,
    readerUnscored: rows.filter(({ reader }) => reader !== 'ok').length,
    exact: grouped(({ group }) => group === 'exact'), maximum: grouped(({ group }) => group === 'maximum'),
    control: grouped(({ group }) => group === 'control'), rows,
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  let runtime, external = false, record = false, name;
  for (let i = 2; i < process.argv.length; i++) {
    const arg = process.argv[i];
    if (arg === '--external') external = true;
    else if (arg === '--record') record = true;
    else if (arg === '--runtime-dir' && process.argv[i + 1]) runtime = process.argv[++i];
    else if (arg === '--out' && /^[a-zA-Z0-9_-]+$/u.test(process.argv[i + 1] ?? '')) name = process.argv[++i];
    else throw new Error('Usage: node eval/fixtures/bounded-output/run.mjs [--record] [--external] [--runtime-dir DIRECTORY] [--out NAME]');
  }
  if (record) {
    if (external) mkdirSync(ignored, { recursive: true });
    await recordBoundedSyntax(input(external));
  } else {
    const data = await runBoundedOutput(runtime, external);
    if (name) {
      mkdirSync(ignored, { recursive: true });
      writeFileSync(resolve(ignored, name + '.json'), JSON.stringify(data, null, 2) + '\n');
    }
    const { rows, ...summary } = data;
    console.log(JSON.stringify(summary, null, 2));
  }
}
