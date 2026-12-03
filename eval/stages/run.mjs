import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runStageCorpus as runSharedCorpus } from '../../libs/evaluation/run.mjs';
import { createStageRunner } from '../../libs/evaluation/runner.mjs';
import { cases } from './cases.mjs';

function sharedFixture(fixture) {
  if (!fixture.internal) return fixture;
  const { expected, absent, internal } = fixture;
  return { ...fixture, variants: [{ name: 'Legacy contract', mode: 'pattern', expected, absent, internal }] };
}

function legacyReceipt({ strategy, variant, admissibility, timing, scenario, step, predecessor, criteria, subjectiveEligibility, ...receipt }) {
  if (receipt.error) {
    const prefix = receipt.id + ': ';
    const reason = receipt.error.slice(prefix.length);
    if (reason.startsWith('Expected one Result variant:')) {
      receipt.error = prefix + reason.replace('Expected one Result variant:', 'Expected outputs:');
    } else if (reason.startsWith('Invalid Result variant ')) {
      receipt.error = prefix + 'Expected outputs:\n' + reason;
    }
  }
  return receipt;
}

export function createStageCaseRunner() {
  const runner = createStageRunner();
  return (fixture, { captureExecution = false } = {}) =>
    legacyReceipt(runner.run(sharedFixture(fixture), { captureExecution }));
}

export function runStageCase(fixture, options) {
  return createStageCaseRunner()(fixture, options);
}

export function runStageCorpus(fixtures = cases) {
  const report = runSharedCorpus(fixtures.map(sharedFixture));
  return {
    passed: report.passed,
    failed: report.failed,
    stages: report.stages.map(({
      exactVariants, patternVariants, constraintsCases, admissible, admissibleWithoutExample, ...legacy
    }) => legacy),
    cases: report.cases.map(legacyReceipt),
  };
}

function main(args) {
  let fixtures = cases;
  if (args.length) {
    const [option, value] = args;
    const property = new Map([['--stage', 'stage'], ['--case', 'id']]).get(option);
    if (args.length !== 2 || !property || !value) throw new Error('Usage: node eval/stages/run.mjs [--stage NAME | --case ID]');
    fixtures = cases.filter((fixture) => fixture[property] === value);
    if (!fixtures.length) throw new Error(`No stage corpus cases match ${option} ${value}`);
  }
  const report = runStageCorpus(fixtures);
  console.log(JSON.stringify(report, null, 2));
  if (report.failed) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
