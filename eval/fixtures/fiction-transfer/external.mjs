// This audit keeps external prompts, parsed syntax and results out of tracked files.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { attrFirst, attrValues, parseSop } from '../../../src/core/sop.mjs';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { digest, readPool, sampleCases } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { inspectFictionTurn } from './run.mjs';

const repository = fileURLToPath(new URL('../../../', import.meta.url));
const directory = resolve(repository, '.cache/fiction-wildchat-transfer');
const seed = 'fiction-explicit-transfer-01';
const limit = 64;
const heldOut = ['general-transfer-01', 'conversation-transfer-02'];
const maxCharacters = 220;
const descriptor = String.raw`(?!(?:of|about|for|with|and|or|why|how|what|where|that|than)\b)[\p{L}\p{N}'’\-]{1,24}`;
const direction = new RegExp(String.raw`^(?:please[ ,]+)?(?:(?:can|could|would) you )?(?:write|tell|create|compose|invent|make(?: up)?|generate|give)(?: (?:me|us))? (?:just )?(?:a|an|one) (?:${descriptor} ){0,5}(?:story|tale)\b`, 'iu');

function isExplicit(text) {
  const prompt = text.trim();
  if (prompt.length > maxCharacters || /[\r\n]|[.!?;]\s+\S/u.test(prompt)) return false;
  return direction.test(prompt);
}

function buildCohort() {
  const { cases, manifestDigest } = readPool('wildchat-1m');
  const excluded = new Set(heldOut.flatMap((holdout) => sampleCases(cases, 1, holdout).map(({ id }) => id)));
  const development = cases.filter(({ id }) => !excluded.has(id));
  const eligible = development.flatMap((row) => {
    const matches = row.turns.flatMap((text, index) => isExplicit(text) ? [{
      text, index, rank: digest(seed + '\0' + row.id + '\0' + index),
    }] : []);
    if (!matches.length) return [];
    return [{ ...row, eligibleTurns: matches.length, selected: matches.sort((a, b) => a.rank.localeCompare(b.rank))[0] }];
  });
  const quota = Math.min(limit, eligible.length);
  const percent = !quota ? 0 : quota === eligible.length ? 100 : (quota - 0.5) * 100 / eligible.length;
  const sampled = quota ? sampleCases(eligible, percent, seed) : [];
  if (sampled.length !== quota) throw new Error('Story transfer sample missed its quota');
  const selected = sampled.map(({ id, selected }) => ({ id: id + '/turn-' + (selected.index + 1), turns: [selected.text] }));
  const strata = new Map();
  for (const row of eligible) {
    const key = row.category + '/' + (row.turns.length === 1 ? 'single' : 'multi');
    const bucket = strata.get(key) ?? { eligibleConversations: 0, eligibleTurns: 0, sampled: 0 };
    bucket.eligibleConversations++;
    bucket.eligibleTurns += row.eligibleTurns;
    strata.set(key, bucket);
  }
  for (const row of sampled) strata.get(row.category + '/' + (row.turns.length === 1 ? 'single' : 'multi')).sampled++;
  return {
    binding: { pool: 'wildchat-1m', manifestDigest, percent, sampleSeed: seed, nlu: 'brainvss' },
    selected,
    summary: {
      manifestDigest, seed, maximum: limit, maxCharacters, excludedSeeds: heldOut, excludedConversations: excluded.size,
      developmentConversations: development.length, developmentTurns: development.reduce((n, row) => n + row.turns.length, 0),
      eligibleConversations: eligible.length, eligibleTurns: eligible.reduce((n, row) => n + row.eligibleTurns, 0),
      selectedConversations: sampled.length, selectionDigest: digest(JSON.stringify(selected.map(({ id }) => id))),
      strata: Object.fromEntries([...strata.entries()].sort(([a], [b]) => a.localeCompare(b))),
    },
  };
}

async function record(cohort) {
  const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), cohort.selected);
  try {
    for (const { turns: [text] } of cohort.selected) await reader.parse(text);
    reader.save(resolve(directory, 'syntax.json'), cohort.binding);
  } finally {
    await reader.close();
  }
}

const simpleDeterminers = new Set(['a', 'an', 'the', 'one', 'this', 'that', 'these', 'those']);

function syntaxProfile(parses) {
  const counts = {
    noClause: 0, singleImperative: 0, singleOtherClause: 0, multipleClauses: 0,
    anyClauseModifier: 0, anyNominalDependent: 0, storyHead: 0, storyHeadNonDeterminerDependent: 0,
    anyRelation: 0, anyCoordination: 0,
  };
  for (const { sop } of parses) {
    const wires = parseSop(sop ?? '');
    const clauses = wires.filter(({ type }) => type === 'syntax.clause');
    const nominals = wires.filter(({ type }) => type === 'syntax.nominal');
    const storyNominals = nominals.filter((wire) => ['story', 'tale'].includes(attrFirst(wire, 'head')?.toLowerCase()));
    const bucket = !clauses.length ? 'noClause' : clauses.length > 1 ? 'multipleClauses'
      : attrFirst(clauses[0], 'form') === 'imperative' ? 'singleImperative' : 'singleOtherClause';
    counts[bucket]++;
    counts.anyClauseModifier += Number(clauses.some((wire) => attrValues(wire, 'modifier').length > 0));
    counts.anyNominalDependent += Number(nominals.some((wire) => attrValues(wire, 'dependent').length > 0));
    counts.storyHead += Number(storyNominals.length > 0);
    counts.storyHeadNonDeterminerDependent += Number(storyNominals.some((wire) => attrValues(wire, 'dependent')
      .some((value) => !simpleDeterminers.has(value.toLowerCase()))));
    counts.anyRelation += Number(wires.some(({ type }) => type === 'syntax.relation'));
    counts.anyCoordination += Number(wires.some(({ type }) => type === 'syntax.coordination'));
  }
  return counts;
}

function firstMissingStoryBoundary(circuit, scored) {
  const goals = new Set(circuit.byType('plan.artifact_goal')
    .filter((wire) => attrFirst(wire, 'artifact') === 'story').map(({ id }) => id));
  if (!goals.size) return 'story_goal';
  const bindings = new Set(circuit.byType('plan.actor_binding')
    .filter((wire) => goals.has(attrFirst(wire, 'goal'))).map(({ id }) => id));
  if (!bindings.size) return 'actor_binding';
  const plans = new Set(circuit.byType('plan.state_plan').filter((wire) => attrFirst(wire, 'status') === 'ready'
    && goals.has(attrFirst(wire, 'goal')) && bindings.has(attrFirst(wire, 'binding'))).map(({ id }) => id));
  if (!plans.size) return 'ready_state_plan';
  if (!circuit.byType('tool.state_result').some((wire) =>
    attrFirst(wire, 'status') === 'state_found' && plans.has(attrFirst(wire, 'plan')))) return 'successful_execution';
  return scored.delivered ? 'complete' : 'delivered_story';
}

async function replay(cohort, runtime) {
  const snapshot = loadSyntaxSnapshot(resolve(directory, 'syntax.json'));
  const reader = replaySyntaxReader(snapshot, cohort.selected, cohort.binding);
  const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')).href);
  const app = await createSynthesizer({ storage: 'sqlite', sqlitePath: resolve(repository, 'knowledge/data/browser.sqlite'), nluReader: reader });
  const rows = [];
  try {
    for (const { id, turns: [prompt] } of cohort.selected) {
      let event;
      try {
        event = await app.createSession().turn(prompt, { captureStages: true });
      } catch {
        rows.push({ id, reader: 'unreported', status: 'error', delivered: false, nativeStoryActivations: null,
          firstMissingStoryBoundary: 'unobserved', form: null, trace: null, humanRelevance: null });
        continue;
      }
      const scored = inspectFictionTurn({ group: 'external', prompt, names: [], topic: [] }, event);
      rows.push({
        id, reader: event.meta.nluStatus, status: event.meta.status, delivered: scored.delivered,
        storyGoals: scored.storyGoals, nativeStoryActivations: scored.native, form: scored.observations?.briefForm ?? null,
        firstMissingStoryBoundary: firstMissingStoryBoundary(event.circuit, scored), trace: scored.trace, humanRelevance: null,
      });
    }
    reader.finish();
  } finally {
    await app.close();
  }
  const statuses = Object.fromEntries([...new Set(rows.map(({ status }) => status))].sort()
    .map((status) => [status, rows.filter((row) => row.status === status).length]));
  const firstMissingStoryBoundaries = Object.fromEntries([...new Set(rows.map((row) => row.firstMissingStoryBoundary))].sort()
    .map((boundary) => [boundary, rows.filter((row) => row.firstMissingStoryBoundary === boundary).length]));
  const delivered = rows.filter((row) => row.delivered);
  return {
    selection: cohort.summary, readerDigest: snapshot.parseDigest, statuses,
    syntaxProfile: syntaxProfile(snapshot.parses), firstMissingStoryBoundaries,
    evaluated: rows.length, readerUnscored: rows.filter(({ reader }) => reader !== 'ok' && reader !== 'unreported').length,
    executionErrors: rows.filter(({ status }) => status === 'error').length,
    turnsWithStoryGoals: rows.filter(({ storyGoals }) => storyGoals > 0).length,
    turnsWithStoryActivation: rows.filter(({ nativeStoryActivations }) => nativeStoryActivations > 0).length,
    delivered: delivered.length, briefDelivered: delivered.filter(({ form }) => form).length,
    verifiedStates: delivered.filter(({ trace }) => trace.statePath && trace.distinctEvents && trace.stateDependencies && trace.orderedRealization).length,
    sourceProvenance: delivered.filter(({ trace }) => trace.sourceRoles).length,
    humanRelevanceMeasured: 0, rows,
  };
}

const cohort = buildCohort();
const [action, name, runtime = repository, ...extra] = process.argv.slice(2);
mkdirSync(directory, { recursive: true });
if ((action === '--select' || action === '--record') && !name) {
  writeFileSync(resolve(directory, 'selection.json'), JSON.stringify(cohort.summary, null, 2) + '\n');
  if (action === '--record') await record(cohort);
  console.log(JSON.stringify(cohort.summary, null, 2));
} else if (action === '--replay' && /^[a-zA-Z0-9_-]+$/u.test(name ?? '') && !extra.length) {
  const { rows, ...summary } = await replay(cohort, runtime);
  writeFileSync(resolve(directory, name + '.json'), JSON.stringify({ ...summary, rows }, null, 2) + '\n');
  console.log(JSON.stringify(summary, null, 2));
} else {
  throw new Error('Usage: node eval/fixtures/fiction-transfer/external.mjs --select | --record | --replay NAME [RUNTIME_DIRECTORY]');
}
