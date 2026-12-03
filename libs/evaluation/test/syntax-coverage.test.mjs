import assert from 'node:assert/strict';
import test from 'node:test';
import { profileSyntaxCoverage } from '../../../eval/diagnostics/syntax-coverage.mjs';
import { digest } from '../../../eval/external/sample.mjs';

const interrogative = '@clause syntax.clause form=interrogative';
const multi = `
@declarative syntax.clause form=declarative
@imperative syntax.clause form=imperative
@fragment syntax.clause form=fragment
@left syntax.nominal head="literal marker not for reporting"
@right syntax.nominal head="another marker"
@relation syntax.relation marker="with" from=$declarative to=$left
@coordination syntax.coordination conjunct=$left conjunct=$right
`;
const nominal = '@word syntax.nominal head="unreported operand"';

function pair() {
  const parse = (sop, status = 'ok', candidates = 1) => ({ sop, status, candidates });
  const parses = [parse(interrogative), parse(multi), parse(multi), parse(null, 'error', 0),
    parse(nominal), parse(null, 'no-match', 0), parse(interrogative), parse(null, 'unavailable', 0)];
  const turn = (n, i, status, outputCount) => ({
    n, user: 'private transcript value ' + i, assistant: 'private reply', outcome: 'unsupported',
    nlu: { status: parses[i].status, candidates: parses[i].candidates },
    stages: status ? [{ name: 'syntax_to_plan', status, outputCount }] : [],
  });
  const binding = { pool: 'fixed', manifestDigest: 'bound-manifest', percent: 50, sampleSeed: 'diagnostic-test' };
  const run = {
    ...binding, nlu: 'actual-reader',
    results: [
      { id: 'private-case-one', transcript: [turn(1, 0, 'quiescent', 2), turn(2, 1, 'quiescent', 0),
        turn(3, 2, 'quiescent', 0), turn(4, 3, 'quiescent', 0)] },
      { id: 'private-case-two', transcript: [turn(1, 4, 'blocked', 1), turn(2, 5, 'quiescent', 0),
        turn(3, 6, undefined), turn(4, 7, undefined)] },
    ],
  };
  Object.assign(run.results[1].transcript[2], {
    outcome: 'error', nlu: { status: 'unreported', candidates: null },
  });
  const selected = run.results.map(({ id, transcript }) => [id, transcript.map(({ user }) => user)]);
  const snapshot = {
    ...binding, version: 1, nlu: 'configured-reader', reader: 'actual-reader',
    sample: digest(JSON.stringify(selected)), parseDigest: digest(JSON.stringify(parses)), parses,
  };
  return { run, snapshot };
}

test('counts every turn once and ranks empty grounding by broad graph structure', async () => {
  const { run, snapshot } = pair();
  const report = await profileSyntaxCoverage(run, snapshot);
  assert.equal(report.conversations, 2);
  assert.deepEqual(report.all, { turns: 8, produced: 1, unsupported: 2, unresolved: 2, nluError: 2, nluNoMatch: 1 });
  assert.deepEqual(report.unsupportedProfiles, [{
    profile: { clauseCount: '3+', clauseForms: ['imperative', 'declarative', 'fragment'], relation: true, coordination: true },
    turns: 2, produced: 0, unsupported: 2, unresolved: 0, nluError: 0, nluNoMatch: 0,
  }]);
  assert.equal(report.profiles.find(({ profile }) => profile.clauseCount === '0').nluError, 2);
  const serialized = JSON.stringify(report);
  assert.doesNotMatch(serialized, /private|unreported operand|literal marker/iu);
  assert.deepEqual(await profileSyntaxCoverage(run, snapshot), report);
});

test('checks exact sample order, reader, binding, checksums and per-turn reader metadata', async () => {
  for (const [mutate, message] of [
    [({ run }) => run.results.reverse(), /sample mismatch/u],
    [({ run }) => run.results[0].transcript[1].user = 'edited input', /sample mismatch/u],
    [({ run }) => run.results[0].transcript[1].n = 1, /Invalid run turn/u],
    [({ run }) => run.results.pop(), /sample mismatch/u],
    [({ run }) => run.pool = 'another-pool', /pool mismatch/u],
    [({ run }) => run.manifestDigest = 'different-manifest', /manifestDigest mismatch/u],
    [({ run }) => run.sampleSeed = 'other-seed', /sampleSeed mismatch/u],
    [({ run }) => run.nlu = 'wrong-reader', /reader mismatch/u],
    [({ snapshot }) => snapshot.parses.reverse(), /checksum mismatch/u],
    [({ run }) => run.results[0].transcript[0].nlu.candidates++, /reader metadata differ/u],
    [({ run }) => run.results[0].transcript[0].stages.push({ name: 'syntax_to_plan' }), /Duplicate syntax-to-plan/u],
  ]) {
    const data = pair();
    mutate(data);
    await assert.rejects(profileSyntaxCoverage(data.run, data.snapshot), message);
  }
});

test('rejects unknown graph inventory and clause forms without exposing the values', async () => {
  for (const sop of ['@a unknown.type value="secret"', '@a syntax.clause form="secret"']) {
    const { run, snapshot } = pair();
    snapshot.parses[0].sop = sop;
    snapshot.parseDigest = digest(JSON.stringify(snapshot.parses));
    await assert.rejects(profileSyntaxCoverage(run, snapshot), (error) => {
      assert.match(error.message, /Unexpected snapshot/u);
      assert.doesNotMatch(error.message, /secret/u);
      return true;
    });
  }
});
