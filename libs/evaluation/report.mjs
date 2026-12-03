import { createHash } from 'node:crypto';
import { formatSop } from '../kernel/src/sop.mjs';

const criterionStatuses = ['pass', 'fail', 'not_applicable', 'not_reached'];
export const defaultSeed = 'stage-evaluation-v1';

function key(seed, ...parts) {
  return createHash('sha256').update(JSON.stringify([seed, ...parts])).digest('hex');
}

function sortByRank(items, rank, tie) {
  return items.map(item => ({ item, rank: rank(item) }))
    .sort((left, right) => left.rank.localeCompare(right.rank) || tie(left.item, right.item))
    .map(({ item }) => item);
}

/** Sample one member of each family before taking a second from any family. */
export function selectStageSample(fixtures, count, seed = defaultSeed) {
  if (!Number.isSafeInteger(count) || count < 1) throw new RangeError('Expected a positive per-stage sample size');
  const stages = Map.groupBy(fixtures, ({ stage }) => stage);
  const selected = [];
  for (const stage of [...stages.keys()].sort()) {
    const families = Map.groupBy(stages.get(stage), ({ family, id }) => family ?? id);
    const ordered = sortByRank([...families.keys()], family => key(seed, stage, family), (a, b) => a.localeCompare(b))
      .map(family => sortByRank(families.get(family), fixture => key(seed, stage, family, fixture.id),
        (a, b) => a.id.localeCompare(b.id)));
    const limit = Math.min(count, stages.get(stage).length);
    let taken = 0;
    for (let round = 0; taken < limit; round++) {
      for (const cases of ordered) {
        if (round >= cases.length) continue;
        selected.push(cases[round]);
        if (++taken === limit) break;
      }
    }
  }
  return selected;
}

export function summarizeCriteria(receipts) {
  const byStage = new Map();
  for (const receipt of receipts) {
    if (!byStage.has(receipt.stage)) byStage.set(receipt.stage, new Map());
    const stage = byStage.get(receipt.stage);
    for (const { id, status } of receipt.criteria ?? []) {
      if (!criterionStatuses.includes(status)) throw new Error('Unknown objective criterion status ' + status);
      if (!stage.has(id)) stage.set(id, { id, pass: 0, fail: 0, not_applicable: 0, not_reached: 0 });
      stage.get(id)[status]++;
    }
  }
  return new Map(Array.from(byStage, ([stage, criteria]) => [stage, Array.from(criteria.values(), counts => ({
    ...counts,
    applicable: counts.pass + counts.fail,
    total: counts.pass + counts.fail + counts.not_applicable + counts.not_reached,
  }))]));
}

function cleared(receipt) {
  return receipt.passed && Array.isArray(receipt.criteria) && receipt.criteria.length > 0
    && receipt.criteria.every(({ status }) => status === 'pass' || status === 'not_applicable');
}

/** Save only public, nonempty actual circuits that reached all symbolic checks. */
export function reviewCandidate(fixture, receipt) {
  const outputs = receipt.execution?.outputs;
  const positiveExploration = receipt.resultPolicy === 'exploration' && receipt.expectation === 'positive';
  if ((fixture.forbidden !== undefined && !positiveExploration) || !cleared(receipt)
      || receipt.status !== 'quiescent' || receipt.expectedStatus !== 'quiescent'
      || receipt.subjectiveEligibility?.eligible !== true || !outputs?.length) return null;
  return {
    case_id: fixture.id,
    stage: fixture.stage,
    family: receipt.family,
    origin: fixture.origin,
    context_sop: [fixture.context, fixture.records, fixture.graph].filter(Boolean).join('\n'),
    request_sop: fixture.input ?? '',
    actual_sop: formatSop(outputs),
    criteria: receipt.criteria,
  };
}

export function buildReviewManifest(receipts, candidates, limit, seed = defaultSeed) {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError('Expected a positive review limit');
  let reason = 'ready_for_optional_review';
  let entries = [];
  if (!receipts.length) reason = 'no_selected_cases';
  else if (!receipts.every(cleared)) reason = 'symbolic_checks_not_cleared';
  else if (!candidates.length) reason = 'no_eligible_actual_circuits';
  else {
    entries = sortByRank(candidates, candidate => key(seed, 'review', candidate.case_id),
      (a, b) => a.case_id.localeCompare(b.case_id)).slice(0, limit);
  }
  return { mode: 'manual', seed, limit, reason, eligible_cases: candidates.length, selected: entries.length, entries };
}
