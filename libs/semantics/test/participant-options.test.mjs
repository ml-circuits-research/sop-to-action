import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { semanticGoalCircuits } from '../src/goal-circuits.mjs';
import { attrFirst as field, parseSop } from '../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../src/interpret-goals.mjs';

const context = (speaker = 'user') => [
  '@context turn.context number=4',
  `@current dialogue.current context=$context speaker=${speaker} position=7 prior_round=3`,
];
const current = (...native) => parseSop([...context(), ...native].join('\n'));
const request = (head = 'it') => current(
  '@clause syntax.clause form=imperative verb="Calibrate" complement=$target',
  `@target syntax.nominal head="${head}"`,
);
const frame = (position, speaker, ...syntax) => ({
  id: 'history.' + position, position, speaker, syntax: parseSop(syntax.join('\n')),
});
const previous = frame(4, 'assistant',
  '@clause syntax.clause form=declarative verb="controls" subject=$target complement=$device',
  '@target syntax.nominal head="sensor" dependent="the"',
  '@device syntax.nominal head="motor"',
);

function labels(result) {
  return result.participantOptions.map(option => {
    const nominal = result.circuit.get(field(option, 'nominal'));
    const evidence = result.circuit.get(field(option, 'frame'));
    return [field(evidence, 'key'), field(evidence, 'speaker'), field(option, 'slot'), field(nominal, 'head')];
  }).sort();
}

test('normal interpretation preserves competing prior grammatical mentions and provenance', () => {
  const earlier = frame(2, 'user',
    '@clause syntax.clause form=declarative verb="moves" subject=$target',
    '@target syntax.nominal head="sensor" dependent="another"',
  );
  const result = interpretSemanticGoals(request(), { priorFrames: [previous, earlier] });
  assert.deepEqual(labels(result), [
    ['history.2', 'user', 'subject', 'sensor'],
    ['history.4', 'assistant', 'complement', 'motor'],
    ['history.4', 'assistant', 'subject', 'sensor'],
  ]);
  const [site] = result.participantSites;
  assert.equal(field(site, 'goal'), result.roots[0].id);
  assert.equal(field(site, 'current'), 'current');
  assert.equal(field(site, 'nominal'), 'target');
  assert.equal(field(site, 'slot'), 'complement');
  assert.equal(field(result.circuit.get('target'), 'head'), 'it');
  assert.equal(new Set(result.participantOptions.map(option => field(option, 'nominal'))).size, 3);
  assert.ok(result.participantOptions.every(option => field(option, 'site') === site.id && !field(option, 'entity')));
});

test('a subject can open a site only when owned by a user goal and licensed by its native head and slot', () => {
  const interrogative = '@clause syntax.clause form=interrogative verb="arrive" subject=$listener';
  const nominal = '@listener syntax.nominal head="They"';
  const result = interpretSemanticGoals(current(interrogative, nominal), { priorFrames: [previous] });
  assert.equal(field(result.participantSites[0], 'slot'), 'subject');
  const unlicensed = [
    request('IT'),
    request('platform'),
    current(interrogative, '@listener syntax.nominal head="controller" dependent="it"'),
    current('@clause syntax.clause form=interrogative verb="is" subject=$listener', '@listener syntax.nominal head="It"'),
    current(interrogative, nominal, '@owner syntax.clause form=declarative verb="reported"',
      '@relation syntax.relation from=$owner to=$clause marker="that"'),
    parseSop([...context('assistant'), interrogative, nominal].join('\n')),
  ];
  for (const input of unlicensed) {
    const result = interpretSemanticGoals(input, { priorFrames: () => assert.fail('No site should demand history') });
    assert.deepEqual(result.participantSites, []);
    assert.deepEqual(result.participantOptions, []);
  }
});

test('history excludes unattached nominals, reported participants, prior questions and predicative complements', () => {
  const reported = frame(1, 'assistant',
    '@outer syntax.clause form=declarative verb="reported" subject=$source',
    '@source syntax.nominal head="operator"',
    '@inner syntax.clause form=declarative verb="failed" subject=$hazard',
    '@hazard syntax.nominal head="switch"',
    '@attachment syntax.relation from=$outer to=$inner marker="that"',
    '@loose syntax.nominal head="device"',
  );
  const asked = frame(3, 'user',
    '@clause syntax.clause form=interrogative verb="works" subject=$questionable',
    '@questionable syntax.nominal head="panel"',
  );
  const predicated = frame(5, 'assistant',
    '@clause syntax.clause form=declarative verb="is" subject=$subject complement=$kind',
    '@subject syntax.nominal head="beacon"',
    '@kind syntax.nominal head="transmitter"',
  );
  const mentioned = frame(6, 'assistant',
    '@clause syntax.clause form=declarative verb="drives" subject=$subject complement=$object',
    '@subject syntax.nominal head="she"',
    '@object syntax.nominal head="everything"',
  );
  let reads = 0;
  const result = interpretSemanticGoals(request(), { priorFrames: () => {
    reads++;
    return [mentioned, predicated, asked, reported];
  } });
  assert.equal(reads, 1);
  assert.deepEqual(labels(result), [
    ['history.1', 'assistant', 'subject', 'operator'],
    ['history.5', 'assistant', 'subject', 'beacon'],
  ]);
  assert.equal(result.circuit.byType('sem.participant_frame').length, 2);
});

test('replay rederives evidence, rejects tampering, and keeps a site open without antecedents', () => {
  const priorFrames = [previous];
  const result = interpretSemanticGoals(request(), { priorFrames });
  const replay = interpretSemanticGoals(result.circuit.wires, { priorFrames });
  assert.deepEqual(replay.circuit.wires, result.circuit.wires);
  const tampered = structuredClone(result.circuit.wires);
  const option = tampered.find(wire => wire.type === 'sem.participant_option');
  option.attrs.slot = ['complement'];
  assert.throws(() => interpretSemanticGoals(tampered, { priorFrames }), /replay/);
  assert.throws(() => interpretSemanticGoals(result.circuit.wires), /replay/);
  const empty = interpretSemanticGoals(request());
  assert.equal(empty.participantSites.length, 1);
  assert.deepEqual(empty.participantOptions, []);
  assert.deepEqual(interpretSemanticGoals(empty.circuit.wires).circuit.wires, empty.circuit.wires);
  assert.throws(() => interpretSemanticGoals(request(), { priorFrames: [{ ...previous, position: 7 }] }), /earlier position/);
  assert.throws(() => interpretSemanticGoals(request(), { priorFrames: [{
    ...previous, syntax: [...previous.syntax, ...parseSop('@raw turn.input text="prohibited"')],
  }] }), /distinct native wires/);
});

test('rejected input accessors cannot supply current, prior or replay evidence', () => {
  const prohibited = () => assert.fail('Read an accessor');
  assert.throws(() => interpretSemanticGoals({ get wires() { return prohibited(); } }), /own data/);
  assert.throws(() => interpretSemanticGoals([{ id: 'x', get type() { return prohibited(); } }]), /own data/);
  assert.throws(() => interpretSemanticGoals(request(), { priorFrames: [{
    ...previous, get syntax() { return prohibited(); },
  }] }), /own data/);
  const enriched = interpretSemanticGoals(request(), { priorFrames: [previous] });
  const forged = structuredClone(enriched.circuit.wires);
  const site = forged.find(wire => wire.type === 'sem.participant_site');
  Object.defineProperty(site.attrs, 'nominal', { get: prohibited, configurable: true });
  assert.throws(() => interpretSemanticGoals(forged, { priorFrames: [previous] }), /own data/);
});

test('goal slices include only their own inverse participant evidence and its references', () => {
  const result = interpretSemanticGoals(request(), { priorFrames: [previous] });
  const [firstGoal] = result.roots;
  const [firstSite] = result.participantSites;
  assert.equal(result.goalCircuits[0].get(firstSite.id).type, 'sem.participant_site');
  assert.equal(result.goalCircuits[0].byType('sem.participant_option').length, 2);
  const second = parseSop([
    '@other.goal sem.request_goal',
    '@other.site sem.participant_site goal=$other.goal',
    '@other.option sem.participant_option site=$other.site',
  ].join('\n'));
  const slices = semanticGoalCircuits(new Circuit([...result.circuit.wires, ...second]));
  const [original, unrelated] = slices;
  assert.ok(original.get(firstGoal.id));
  assert.ok(!original.get('other.option'));
  assert.ok(unrelated.get('other.option'));
  assert.ok(!unrelated.get(firstSite.id));
  assert.equal(unrelated.byType('sem.participant_frame').length, 0);
});
