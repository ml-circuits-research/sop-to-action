import { digest } from './sample.mjs';

function anomalyCount(result) {
  return result.transcript.reduce((count, turn) => count
    + turn.checks.filter((check) => check.ok === false).length
    + turn.signals.filter((signal) => ['opposite_direct_answers', 'empty_reply', 'missing_reply'].includes(signal)).length, 0)
    + (result.metrics?.weirdTurns ?? 0);
}

function proxyDisagreement(result) {
  const proxy = result.metrics?.natAuto;
  const disagrees = result.transcript.some((turn) => turn.wireProof?.outcome === 'unsupported'
    || turn.checks.some((check) => check.ok === false));
  return disagrees && typeof proxy === 'number' ? proxy : -1;
}

/** Optional review queue. This never runs a judge or changes automatic scores. */
export function selectBlindReview(run, budget = 0) {
  if (!Number.isInteger(budget) || budget < 0 || budget > 2) throw new Error('Blind review budget must be 0, 1 or 2');
  if (!budget || !run.cases.length) return [];
  const rank = (id) => digest(`${run.sampleSeed}\0blind-review\0${id}`);
  const ordered = [...run.cases].sort((a, b) => rank(a).localeCompare(rank(b)));
  const [random, ...others] = ordered;
  const picks = [{ id: random, reason: 'seeded_sample' }];
  if (budget > 1 && others.length) {
    const ranked = others.map((id) => ({
      id, disparity: proxyDisagreement(run.results[id]), anomaly: anomalyCount(run.results[id]),
    }));
    ranked.sort((a, b) => b.disparity - a.disparity || b.anomaly - a.anomaly || rank(a.id).localeCompare(rank(b.id)));
    const { id, disparity, anomaly } = ranked[0];
    picks.push({ id, reason: disparity >= 0 ? 'proxy_disagreement' : anomaly ? 'anomaly_review' : 'seeded_sample' });
  }
  return picks.map((item, i) => ({ ticket: `Case ${i + 1}`, ...item }));
}

export function buildBlindReview(run) {
  return run.blindReview.flatMap(({ ticket, id }) => [
    `## ${ticket}`, '',
    ...run.results[id].transcript.flatMap(({ user, assistant }) => [
      '**User**', '', ...String(user).split('\n').map((line) => `> ${line}`), '',
      '**Assistant**', '', ...String(assistant).split('\n').map((line) => `> ${line}`), '',
    ]),
  ]).join('\n');
}
