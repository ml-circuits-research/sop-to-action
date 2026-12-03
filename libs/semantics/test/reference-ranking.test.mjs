import assert from 'node:assert/strict';
import test from 'node:test';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { loadLegacyStageCase } from '../../evaluation/legacy-fixture.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { mergeWireDefaults } from '../../kernel/src/wire-context.mjs';
import { localFirstReferenceStrategies, referenceRankingStrategies } from '../src/strategies/reference-ranking.mjs';

const stageName = 'syntax_to_semantics';
const baseline = compileWireProgram(null, stageName);
const optIn = compileWireProgram(null, stageName, { stageStrategies: referenceRankingStrategies });
const preset = compileWireProgram(null, stageName, { stageStrategies: localFirstReferenceStrategies });

function fixture(name) {
  return loadLegacyStageCase(stageName + '/semantic-reference/' + name).input;
}

const competing = fixture('prior-mention-competes-with-previous-turn-topic');
const profile = '@profile sem.reference_policy name="Contextual origin preference"';
function policy(local = 10, retained = 20) {
  return [
    profile,
    '@local sem.reference_preference policy=$profile origin=prior_mention rank=' + local,
    '@retained sem.reference_preference policy=$profile origin=previous_description rank=' + retained,
  ].join('\n');
}

function run(text, context = '', compiled = optIn) {
  const { validator, strategies, program: [{ stage, registry, defaults, limits }] } = compiled;
  const result = strategies.execute({
    input: mergeWireDefaults(parseSop(text + '\n' + context), defaults),
    stage,
    registry,
    options: {
      ...limits,
      schemas: new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]),
    },
  });
  const byType = type => result.outputs.filter(wire => wire.type === type);
  return {
    ...result,
    ranks: byType('sem.reference_rank'),
    decisions: byType('sem.reference_decision'),
    candidates: byType('sem.reference_candidate'),
    states: byType('sem.resolution_state'),
    references: byType('sem.reference'),
    get: id => result.wires.find(wire => wire.id === id),
  };
}

function decision(result, status) {
  assert.equal(result.status, 'quiescent');
  assert.equal(result.decisions.length, 1);
  const [choice] = result.decisions;
  assert.equal(attrFirst(choice, 'status'), status);
  assert.equal(attrFirst(result.states[0], 'status'), 'ambiguous');
  assert.deepEqual(result.references, []);
  assert.deepEqual(new Set(attrValues(choice, 'candidate')), new Set(result.candidates.map(({ id }) => id)));
  assert.deepEqual(new Set(attrValues(choice, 'ranking')), new Set(result.ranks.map(({ id }) => id)));
  assert.equal(attrFirst(choice, 'basis'), attrFirst(result.states[0], 'basis'));
  return choice;
}

test('one method preserves raw evidence while declared row ranks can reverse the assumption', () => {
  const reference = run(competing, policy(), baseline);
  assert.deepEqual(reference.ranks, []);
  assert.deepEqual(reference.decisions, []);

  for (const [context, origin, preference] of [
    [policy(), 'prior_mention', 'local'],
    [policy(20, 10), 'previous_description', 'retained'],
  ]) {
    const result = run(competing, context);
    const choice = decision(result, 'assumed');
    const selected = result.get(attrFirst(choice, 'selected'));
    const rank = result.get(attrFirst(choice, 'selected_rank'));
    assert.equal(attrFirst(selected, 'origin'), origin);
    assert.equal(attrFirst(rank, 'candidate'), selected.id);
    assert.equal(attrFirst(rank, 'preference'), preference);
    assert.equal(attrFirst(rank, 'rank'), '10');
    assert.equal(attrFirst(rank, 'policy'), 'profile');
    assert.deepEqual(result.candidates, reference.candidates);
    assert.deepEqual(result.states, reference.states);
  }

  const example = run(competing, '', preset);
  assert.equal(attrFirst(example.get(attrFirst(decision(example, 'assumed'), 'selected')), 'origin'), 'prior_mention');
  assert.deepEqual(run(competing).outputs, run(competing, '', baseline).outputs);
});

test('equal integer minima leave both candidates unresolved', () => {
  for (const context of [policy(10, 10), policy('010', 10)]) {
    const result = run(competing, context);
    const choice = decision(result, 'tie');
    assert.equal(result.ranks.length, 2);
    assert.equal(attrFirst(choice, 'selected'), undefined);
    assert.equal(attrFirst(choice, 'selected_rank'), undefined);
  }
});

test('distinct equally preferred candidates from one origin stay tied', () => {
  const result = run(fixture('two-previous-topics-preserve-both-candidates'), policy());
  const choice = decision(result, 'tie');
  assert.deepEqual(result.ranks.map(rank => attrFirst(rank, 'origin')), ['previous_description', 'previous_description']);
  assert.equal(attrFirst(choice, 'selected'), undefined);
});

test('duplicate surface labels retain their distinct evidence and tie at the same rank', () => {
  const result = run(fixture('duplicate-labels-keep-distinct-aligned-mentions'), policy());
  const choice = decision(result, 'tie');
  assert.deepEqual(result.candidates.map(candidate => attrFirst(candidate, 'entity')), ['the crate', 'the crate']);
  assert.deepEqual(new Set(result.candidates.map(candidate => attrFirst(candidate, 'antecedent_span'))),
    new Set(['first.head', 'second.head']));
  assert.equal(attrFirst(choice, 'selected'), undefined);
});

test('missing rows and duplicate declarations have different audit outcomes', () => {
  const missing = run(competing, policy().replace(/^@retained .*$/mu, ''));
  assert.equal(attrFirst(decision(missing, 'unranked'), 'selected'), undefined);
  assert.equal(missing.ranks.length, 1);

  const duplicate = run(competing, policy() + '\n@duplicate sem.reference_preference policy=$profile origin=prior_mention rank=10');
  assert.equal(attrFirst(decision(duplicate, 'policy_conflict'), 'selected'), undefined);
  assert.equal(duplicate.ranks.length, 3);

  const profiles = run(competing, policy() + '\n@other sem.reference_policy name="Other"');
  const choice = decision(profiles, 'policy_conflict');
  assert.deepEqual(new Set(attrValues(choice, 'policy')), new Set(['profile', 'other']));
  assert.equal(profiles.ranks.length, 0);
});

test('a licensed candidate with a text mismatch cannot be selected or dropped to create a winner', () => {
  for (const [start, end] of [['start=4 end=9', 'start=5 end=10'], ['start=15 end=18', 'start=14 end=17']]) {
    const result = run(competing.replace(start, end), policy());
    const choice = decision(result, 'evidence_conflict');
    assert.equal(attrFirst(choice, 'selected'), undefined);
  }
});

test('only a competing licensed candidate with a unique grammatical site enters ranking', () => {
  const input = competing.replace(/^@focus .*$/mu, '');
  const single = run(input, policy());
  assert.equal(attrFirst(single.states[0], 'status'), 'candidate_only');
  assert.deepEqual(single.ranks, []);
  assert.deepEqual(single.decisions, []);

  const alternateSite = '@alternate syntax.clause form=declarative verb="was" subject=$property';
  const sites = run(competing + '\n' + alternateSite, policy());
  assert.equal(attrFirst(sites.states[0], 'status'), 'ambiguous');
  assert.deepEqual(sites.ranks, []);
  assert.deepEqual(sites.decisions, []);
});
