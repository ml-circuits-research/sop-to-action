import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { attrFirst as field } from '../../../../kernel/src/sop.mjs';
import { projectParticipantOptions } from '../../../src/participant-options.mjs';
import { verifyContext } from '../../native-session/audit.mjs';
import { evaluateFixture, readFixture } from '../fixtures.mjs';

const pools = ['mtbench', 'arc', 'ifeval'];
const panel = JSON.parse(readFileSync(new URL('first-panel.json', import.meta.url), 'utf8'));
const reference = panel[1];
const linked = wire => Boolean(field(wire, 'context_relation'));
const historical = wire => field(wire, 'source') === 'history';

function compare(current, earlier) {
  let currentId = 'official.current';
  const ids = new Set(current.syntax.map(wire => wire.id));
  while (ids.has(currentId)) currentId += '.next';
  const input = [...current.syntax, { id: currentId, type: 'dialogue.current', attrs: {
    speaker: [current.speaker], position: [String(current.position)],
  } }];
  const control = projectParticipantOptions(input, { priorFrames: earlier, linkedLocalContexts: false });
  const experiment = projectParticipantOptions(input, { priorFrames: earlier });
  assert.deepEqual(experiment.roots, control.roots);
  assert.deepEqual(experiment.outcome, control.outcome);
  assert.deepEqual(experiment.participantSites, control.participantSites);
  assert.deepEqual(experiment.participantOptions.filter(wire => !linked(wire)), control.participantOptions);
  assert.deepEqual(experiment.participantPreferences.filter(wire => field(wire, 'tier') !== 'linked_local_context'),
    control.participantPreferences);
  verifyContext(experiment, input, earlier);
  const admissions = experiment.participantOptions.filter(linked);
  return {
    linked: admissions.length,
    direct: admissions.filter(option => field(experiment.circuit.get(field(option, 'context_policy')), 'link') === 'native_dependency').length,
    proform: admissions.filter(option => field(experiment.circuit.get(field(option, 'context_policy')), 'link') === 'conditional_proform').length,
    history: control.participantOptions.filter(historical).length,
    localBefore: control.participantOptions.filter(option => !historical(option)).length,
    localAfter: experiment.participantOptions.filter(option => !historical(option)).length,
  };
}

const all = {};
let R02;
for (const pool of pools) {
  const directory = new URL('../' + pool + '/cases/', import.meta.url);
  const totals = { turns: 0, turnsWithLinkedOptions: 0, direct: 0, proform: 0, history: 0, localBefore: 0, localAfter: 0 };
  for (const filename of readdirSync(directory).sort()) {
    const { item } = readFixture(pool, filename, readFileSync(new URL(filename, directory), 'utf8'));
    evaluateFixture(item);
    const earlier = item.prior.map(frame => ({ ...frame, id: item.pool + '/' + item.id + '/m' + frame.position }));
    const row = compare(item.current, earlier);
    if (item.pool === reference.pool && item.id === reference.id && item.current.position === reference.position) {
      assert.equal(item.promptDigest, reference.promptDigest);
      assert.equal(R02, undefined);
      R02 = row;
    }
    totals.turns++;
    if (row.linked) totals.turnsWithLinkedOptions++;
    for (const key of ['direct', 'proform', 'history', 'localBefore', 'localAfter']) totals[key] += row[key];
  }
  all[pool] = totals;
}
assert.equal(Object.values(all).reduce((sum, row) => sum + row.turns, 0), 480);

assert.ok(R02, 'Expected the pinned R02 source fixture');
assert.equal(R02.proform, 1);
assert.equal(R02.history, 2);
console.log(JSON.stringify({ officialTurns: 480, byPool: all, maskedCase: { R02 } }, null, 2));
