import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { attrFirst as field } from '../../../kernel/src/sop.mjs';
import { projectNativeEventFrames } from '../../src/index.mjs';
import { defaultCatalogSha256, verifyEventFrames } from './oracle.mjs';
import { writePacket } from './packet.mjs';
import { admittedA2, officialNativeCases } from './source.mjs';

const { values } = parseArgs({ options: { packet: { type: 'boolean' } } });
const { fixtures, source } = officialNativeCases();
const counts = () => ({
  turns: 0, noNativeSyntaxTurns: 0, noGoalTurns: 0, ineligibleGoalTurns: 0, eligibleWithoutFrameTurns: 0,
  zeroFrameTurns: 0, withFrameTurns: 0, goals: 0, eligibleGoals: 0, ineligibleGoals: 0, eligibleGoalsWithoutFrames: 0,
  goalsWithFrames: 0, goalsWithMultipleFrames: 0, ineligibleByReason: {}, frames: 0, framesWithoutPortEvidence: 0,
  frameCounts: {}, forms: { imperative: 0, interrogative: 0 }, polarities: { unmarked: 0, explicit_negative: 0 },
  roles: { open: 0, supported: 0, alternatives: 0 }, rolesByName: {}, ports: { direct: 0, tentative: 0 },
  portKinds: { direct_complement: 0, prepositional_object: 0 }, projectedCallWires: 0,
});
const total = counts();
const byPool = Object.fromEntries(Object.keys(source).map(pool => [pool, counts()]));
const review = [];
const bump = (bucket, key) => { bucket[key] = (bucket[key] ?? 0) + 1; };

for (const entry of fixtures) {
  const { filename, item, pool } = entry;
  try {
    const { a2, priorFrames } = admittedA2(item);
    const original = structuredClone(a2.circuit.wires);
    const projected = projectNativeEventFrames(a2.circuit);
    assert.deepEqual(a2.circuit.wires, original, 'Opt-in projection mutated the admitted A2 circuit');
    const { eligibility, additions } = verifyEventFrames(a2, projected);
    const byGoal = new Map(a2.roots.map(root => [root.id, 0]));
    for (const frame of projected.eventFrames) byGoal.set(field(frame, 'goal'), byGoal.get(field(frame, 'goal')) + 1);
    const ineligible = [...eligibility.values()].filter(Boolean);
    const eligibleGoals = eligibility.size - ineligible.length;
    const found = projected.eventFrames.length > 0;
    for (const report of [total, byPool[pool]]) {
      const goalsWithFrames = [...byGoal.values()].filter(n => n > 0).length;
      report.turns++;
      report.noNativeSyntaxTurns += Number(item.current.syntax.length === 0);
      report.noGoalTurns += Number(!eligibility.size);
      report.ineligibleGoalTurns += Number(eligibility.size > 0 && !eligibleGoals);
      report.eligibleWithoutFrameTurns += Number(eligibleGoals > 0 && !found);
      report.zeroFrameTurns += Number(!found);
      report.withFrameTurns += Number(found);
      report.goals += eligibility.size;
      report.eligibleGoals += eligibleGoals;
      report.ineligibleGoals += ineligible.length;
      report.eligibleGoalsWithoutFrames += eligibleGoals - goalsWithFrames;
      report.goalsWithFrames += goalsWithFrames;
      report.goalsWithMultipleFrames += [...byGoal.values()].filter(n => n > 1).length;
      for (const reason of ineligible) bump(report.ineligibleByReason, reason);
      report.frames += projected.eventFrames.length;
      report.projectedCallWires += additions.filter(wire => /^(tool|exec|plan)\./u.test(wire.type)).length;
      for (const frame of projected.eventFrames) {
        report.framesWithoutPortEvidence += Number(!projected.eventPorts.some(port => field(port, 'event') === frame.id));
        bump(report.frameCounts, field(frame, 'frame'));
        bump(report.forms, field(frame, 'form'));
        bump(report.polarities, field(frame, 'polarity'));
      }
      for (const role of projected.eventRoles) {
        const status = field(role, 'status');
        bump(report.roles, status);
        bump(report.rolesByName[field(role, 'role')] ??= {}, status);
      }
      for (const port of projected.eventPorts) {
        bump(report.ports, field(port, 'attachment'));
        bump(report.portKinds, field(port, 'kind'));
      }
    }
    if (values.packet) {
      const tags = new Set(projected.eventRoles.map(role => field(role, 'status')));
      if (projected.eventFrames.some(frame => field(frame, 'form') === 'interrogative'
          || field(frame, 'polarity') === 'explicit_negative')) tags.add('question_or_prohibition');
      if (!a2.roots.length) tags.add('no_goal');
      else if (!eligibleGoals) tags.add('ineligible_goal');
      review.push({ ...entry, priorFrames, projected, additions, tags: [...tags] });
    }
  } catch (error) {
    throw new Error(pool + '/' + filename + ': ' + error.message, { cause: error });
  }
}

assert.equal(total.turns, 480);
assert.equal(total.goals, total.eligibleGoals + total.ineligibleGoals);
assert.equal(total.eligibleGoals, total.goalsWithFrames + total.eligibleGoalsWithoutFrames);
assert.equal(total.turns, total.noGoalTurns + total.ineligibleGoalTurns + total.eligibleWithoutFrameTurns + total.withFrameTurns);
const receipt = { source, catalogSha256: defaultCatalogSha256, total, byPool };
if (values.packet) {
  execFileSync(process.execPath, ['--test', fileURLToPath(new URL('oracle.test.mjs', import.meta.url))]);
  console.error(JSON.stringify(writePacket(review, receipt)));
}
console.log(JSON.stringify(receipt, null, 2));
