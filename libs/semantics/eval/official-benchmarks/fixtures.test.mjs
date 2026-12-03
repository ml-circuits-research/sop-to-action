import assert from 'node:assert/strict';
import test from 'node:test';
import { captureFixtures, evaluateFixture, readFixture, renderFixture, replayFixture } from './fixtures.mjs';

const hex = 'a'.repeat(64);
const identity = { name: 'test', sha256: hex };
const binding = {
  format: 2, model: identity, revision: 'b'.repeat(40), dependencyTree: hex, station: identity,
  readings: 1, device: 'cpu', delta: 1, beam: 8,
  runtime: { node: 'v22.0.0', v8: '1.0', platform: 'linux', arch: 'x64', python: '3.12.0',
    numpy: '1.0', torch: '2.0+cpu', ompThreads: 1 },
  source: hex,
};
const source = (...rows) => ({ pool: 'mtbench', binding, rows });
const row = (id, ...syntax) => ({
  id, category: 'reasoning', frames: syntax.map(sop => ({ promptDigest: hex, sop })),
});
const fact = [
  '@clause syntax.clause form=declarative verb="controls" subject=$device complement=$part',
  '@device syntax.nominal head="sensor"',
  '@part syntax.nominal head="motor"',
].join('\n');
const referral = [
  '@clause syntax.clause form=imperative verb="calibrate" complement=$device',
  '@device syntax.nominal head="it"',
].join('\n');

test('a missing native capture is rendered explicitly and skipped by the next user Context', () => {
  const [first, unavailable, followup, independent] = captureFixtures(source(
    row('81', fact, null, referral), row('82', referral),
  ));
  assert.deepEqual(first.prior, []);
  const missed = evaluateFixture(unavailable);
  assert.equal(missed.status, 'missing_syntax');
  assert.deepEqual(missed.matrices, []);
  assert.equal(missed.historicalOptions, 0);
  assert.equal(missed.participantSites, 0);
  const rendered = renderFixture(unavailable, missed);
  assert.match(rendered, /## Request\n\n### User position 2\n\nNo native syntax captured\./u);
  assert.deepEqual(readFixture('mtbench', '0001-02.md', rendered), { item: unavailable, result: missed });
  assert.deepEqual(followup.prior.map(frame => frame.position), [1]);
  const referenced = evaluateFixture(followup);
  assert.equal(referenced.status, 'goal_hypotheses');
  assert.equal(referenced.participantSites, 1);
  assert.equal(referenced.historicalOptions, 2);
  assert.equal(evaluateFixture(independent).historicalOptions, 0);
});

test('fixture results capture independent native roots and unresolved grouping', () => {
  const [item] = captureFixtures(source(row('81', [
    '@ask syntax.clause form=interrogative verb="arrived" modifier="When"',
    '@tell syntax.clause form=imperative verb="report"',
  ].join('\n'))));
  const result = evaluateFixture(item);
  assert.deepEqual(result.matrices, [
    { clause: 'ask', form: 'interrogative' }, { clause: 'tell', form: 'imperative' },
  ]);
  assert.equal(result.group, 'relationship_unresolved');
  assert.equal(result.informationDemands, 1);
  const document = renderFixture(item, result);
  assert.equal(renderFixture(item, evaluateFixture(item)), document);
  assert.throws(() => readFixture('mtbench', '0001-02.md', document));
  assert.throws(() => readFixture('ifeval', '0001-01.md', document));
  assert.throws(() => readFixture('mtbench', '0001-01.md', document.replace('## Result', '## Answers')));
});

test('the writer rejects raw carriers, answer fields, duplicate cases and nonnative evidence', () => {
  assert.throws(() => captureFixtures(source(row('81', '@entry turn.input text="source"'))), /only native syntax/u);
  assert.throws(() => captureFixtures(source({ ...row('81', fact), answer: 'reference' })), /Unexpected capture fields/u);
  assert.throws(() => captureFixtures(source(row('81', null), row('81', null))), /Duplicate official case ID/u);
  assert.throws(() => captureFixtures(source(row('81', '@entry sem.request_goal'))), /only native syntax/u);
});

test('the fixture reader rejects misplaced, future, absent or assistant Context', () => {
  const [first, followup] = captureFixtures(source(row('81', fact, referral)));
  const document = renderFixture(followup, evaluateFixture(followup));
  assert.ok(first.current.syntax.length);
  assert.throws(() => readFixture('mtbench', '0001-02.md', document.replace('User position 1', 'User position 2')),
    /ordered earlier available user frames/u);
  assert.throws(() => readFixture('mtbench', '0001-02.md', document.replace('User position 1', 'Assistant position 1')),
    /Expected a user position/u);
  const missing = { ...followup, prior: [{ ...followup.prior[0], syntax: [] }] };
  assert.throws(() => readFixture('mtbench', '0001-02.md', renderFixture(missing, evaluateFixture(missing))),
    /ordered earlier available user frames/u);
});

test('live fixture audit accepts a changed diagnostic count while explicit baseline verification detects drift', () => {
  const [item] = captureFixtures(source(row('81', '@ask syntax.clause form=interrogative verb="arrived" modifier="When"')));
  const observed = evaluateFixture(item);
  const earlier = { ...observed, informationDemands: 0 };
  assert.equal(observed.informationDemands, 1);
  const fixture = readFixture('mtbench', '0001-01.md', renderFixture(item, earlier));
  assert.deepEqual(replayFixture(fixture), observed);
  assert.throws(() => replayFixture(fixture, { verifyBaseline: true }), /differ from the saved baseline/u);
});

test('live official audit distinguishes a coordinated partial root from individual matrix roots', () => {
  const [item] = captureFixtures(source(row('81', [
    '@a syntax.clause form=imperative verb="prepare"',
    '@b syntax.clause form=imperative verb="omit"',
    '@group syntax.coordination conjunct=$a conjunct=$b conjunction="but"',
  ].join('\n'))));
  const current = evaluateFixture(item);
  assert.equal(current.status, 'goal_hypotheses');
  assert.deepEqual(current.matrices, []);
  assert.deepEqual(current.coordinated, [{ coordination: 'group', status: 'partial', activation: 'unresolved' }]);
  const { coordinated, ...priorObservation } = current;
  const previous = { ...priorObservation, status: 'no_licensed_goal', reason: 'no_independent_request_form' };
  const saved = readFixture('mtbench', '0001-01.md', renderFixture(item, previous));
  assert.deepEqual(replayFixture(saved), current);
  assert.throws(() => replayFixture(saved, { verifyBaseline: true }), /differ from the saved baseline/u);
});

test('live fixture counts include owned candidates without adding required fields to legacy baseline observations', () => {
  const [item] = captureFixtures(source(row('81', [
    '@write syntax.clause form=imperative verb="compose" complement=$content',
    '@content syntax.nominal dependent="a" head="note"',
    '@edge syntax.relation from=$write to=$format marker="in"',
    '@format syntax.nominal head="CSV"',
  ].join('\n'))));
  const result = evaluateFixture(item);
  assert.equal(result.responseConstraints, 0);
  assert.ok(!Object.hasOwn(result, 'ownedResponseConstraints'));
  const live = replayFixture({ item, result }, { verifyBaseline: true, includeOwned: true });
  assert.equal(live.siblingResponseConstraints, 0);
  assert.equal(live.ownedResponseConstraints, 1);
  assert.equal(live.responseConstraints, 1);
});
