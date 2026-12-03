import { createHash } from 'node:crypto';
import { createStageRunner } from './runner.mjs';
import { formatSop } from '../kernel/src/sop.mjs';
import { writeStageCase } from './markdown.mjs';

function outcome(fixture, receipt) {
  if (!receipt.passed) return 'failed';
  if (fixture.resultPolicy === 'exploration' && fixture.expectation === 'positive'
      && !receipt.subjectiveEligibility?.eligible) return 'unfulfilled';
  return 'accepted';
}

function summarize(receipt, status) {
  const outputDigest = receipt.execution
    ? createHash('sha256').update(formatSop(receipt.execution.outputs)).digest('hex') : null;
  return {
    outputDigest, status, strategy: receipt.strategy, outputs: receipt.outputCount,
    failedCheck: receipt.criteria.find(check => check.status === 'fail')?.id ?? null,
  };
}

/** Compare stage implementations on exactly the same ordered data and independent checks. */
export function compareStageStrategies(fixtures, incumbent, challenger) {
  if (!fixtures.length || new Set(fixtures.map(row => row.stage)).size !== 1
      || new Set(fixtures.map(row => row.id)).size !== fixtures.length) {
    throw new Error('Paired evaluation requires unique cases from one stage');
  }
  const rows = [];
  const groups = new Map();
  const left = createStageRunner({ stageStrategies: incumbent });
  const right = createStageRunner({ stageStrategies: challenger });
  const digest = createHash('sha256');
  for (const fixture of fixtures) {
    digest.update(writeStageCase(fixture)).update('\0');
    const reference = left.run(fixture, { captureExecution: true });
    const candidate = right.run(fixture, { captureExecution: true });
    const before = outcome(fixture, reference), after = outcome(fixture, candidate);
    const policy = fixture.resultPolicy ?? 'alternatives';
    const counts = groups.get(policy) ?? { cases: 0, bothAccepted: 0, bothEmpty: 0, distinctAcceptedOutputs: 0, neitherAccepted: 0, gains: 0, regressions: 0 };
    groups.set(policy, counts);
    counts.cases++;
    const a = before === 'accepted', b = after === 'accepted';
    const referenceData = summarize(reference, before);
    const candidateData = summarize(candidate, after);
    if (a && b) {
      counts.bothAccepted++;
      if (reference.outputCount === 0 && candidate.outputCount === 0) counts.bothEmpty++;
      if (referenceData.outputDigest !== candidateData.outputDigest) counts.distinctAcceptedOutputs++;
    }
    else if (!a && !b) counts.neitherAccepted++;
    else if (b) counts.gains++;
    else counts.regressions++;
    rows.push({ id: fixture.id, family: fixture.family, policy,
      reference: referenceData, candidate: candidateData });
  }
  return { stage: fixtures[0].stage, cases: fixtures.length, fixtureDigest: digest.digest('hex'),
    byPolicy: Object.fromEntries(groups), rows };
}
