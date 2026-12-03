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

test('history accepts an asked-about participant and excludes unattached nominals, reported participants and predicative complements', () => {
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
    ['history.3', 'user', 'subject', 'panel'],
    ['history.5', 'assistant', 'subject', 'beacon'],
  ]);
  assert.equal(result.circuit.byType('sem.participant_frame').length, 3);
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
    '@other.preference sem.participant_preference option=$other.option',
  ].join('\n'));
  const slices = semanticGoalCircuits(new Circuit([...result.circuit.wires, ...second]));
  const [original, unrelated] = slices;
  assert.ok(original.get(firstGoal.id));
  assert.ok(!original.get('other.option'));
  assert.ok(!original.get('other.preference'));
  assert.ok(unrelated.get('other.preference'));
  assert.equal(unrelated.byType('sem.participant_preference').length, 1);
  assert.ok(unrelated.get('other.option'));
  assert.ok(!unrelated.get(firstSite.id));
  assert.equal(unrelated.byType('sem.participant_frame').length, 0);
});

function preferenceByOption(result) {
  return new Map(result.participantPreferences.map(wire => [field(wire, 'option'), wire]));
}

test('interrogatives and imperatives from either speaker can introduce prior mentions', () => {
  for (const speaker of ['user', 'assistant']) {
    for (const form of ['interrogative', 'imperative']) {
      const recent = frame(6, speaker,
        `@clause syntax.clause form=${form} verb="inspect" complement=$target`,
        '@target syntax.nominal head="actuator"',
      );
      const result = interpretSemanticGoals(request(), { priorFrames: [recent, previous] });
      const [first, ...rest] = result.participantOptions;
      assert.equal(field(result.circuit.get(field(first, 'nominal')), 'head'), 'actuator');
      assert.deepEqual(rest.map(wire => field(wire, 'frame')), ['participant.frame.4', 'participant.frame.4']);
      const preferences = preferenceByOption(result);
      const top = preferences.get(first.id);
      assert.equal(field(top, 'tier'), 'most_recent_history');
      assert.equal(field(top, 'position'), '6');
      assert.equal(field(top, 'latest_frame'), field(first, 'frame'));
      assert.ok(rest.every(wire => field(preferences.get(wire.id), 'tier') === 'earlier_history'));
      const [slice] = result.goalCircuits;
      assert.ok(slice.get(field(top, 'policy')));
      assert.ok(slice.get(field(first, 'slot_policy')));
      assert.ok(slice.get(field(first, 'context_policy')));
      assert.ok(slice.get(field(result.participantSites[0], 'reference_form')));
    }
  }
});

test('latest eligible frame preserves ties, excludes question operators and quantifiers, and allows multiple independent roots', () => {
  const recent = frame(5, 'user',
    '@first syntax.clause form=interrogative verb="inspect" subject=$who complement=$sensor complement=$generic',
    '@who syntax.nominal head="Who"',
    '@sensor syntax.nominal head="sensor"',
    '@generic syntax.nominal head="valve" dependent="which"',
    '@second syntax.clause form=imperative verb="replace" complement=$controller complement=$quantified',
    '@controller syntax.nominal head="controller"',
    '@quantified syntax.nominal head="module" dependent="each"',
  );
  const distractor = frame(6, 'assistant',
    '@only syntax.clause form=interrogative verb="move" subject=$actor complement=$generic',
    '@actor syntax.nominal head="they"',
    '@generic syntax.nominal head="anything"',
  );
  const inputs = [previous, recent, distractor];
  const result = interpretSemanticGoals(request(), { priorFrames: inputs });
  const preferences = preferenceByOption(result);
  const strongest = result.participantOptions.filter(option => field(preferences.get(option.id), 'tier') === 'most_recent_history');
  assert.deepEqual(strongest.map(wire => field(result.circuit.get(field(wire, 'nominal')), 'head')).sort(), ['controller', 'sensor']);
  assert.ok(result.participantPreferences.every(preference => field(preference, 'latest_frame') === 'participant.frame.5'));
  assert.deepEqual(interpretSemanticGoals(result.circuit.wires, { priorFrames: [...inputs].reverse() }).circuit.wires,
    result.circuit.wires);
  const forged = structuredClone(result.circuit.wires);
  forged.find(wire => wire.type === 'sem.participant_preference').attrs.tier = ['local_context'];
  assert.throws(() => interpretSemanticGoals(forged, { priorFrames: inputs }), /replay/);
  const alteredPolicy = structuredClone(result.circuit.wires);
  alteredPolicy.find(wire => wire.type === 'sem.participant_context_policy').attrs.form = ['declarative'];
  assert.throws(() => interpretSemanticGoals(alteredPolicy, { priorFrames: inputs }), /replay/);
});

test('an isolated local statement supplies unordered topic options while multiple or embedded statements abstain', () => {
  const question = '@clause syntax.clause form=interrogative verb="stopped" subject=$target';
  const pronoun = '@target syntax.nominal head="it"';
  const description = '@context_clause syntax.clause form=declarative verb="has" subject=$component';
  const nominal = '@component syntax.nominal head="lamp"';
  const result = interpretSemanticGoals(current(question, pronoun, description, nominal), { priorFrames: [previous] });
  const [local] = result.participantOptions.filter(option => field(option, 'source') === 'local');
  assert.equal(field(local, 'current'), 'current');
  assert.equal(field(local, 'frame'), undefined);
  assert.equal(field(local, 'nominal'), 'component');
  const localPreference = preferenceByOption(result).get(local.id);
  assert.equal(field(localPreference, 'tier'), 'local_context');
  assert.equal(field(localPreference, 'position'), undefined);
  assert.equal(field(localPreference, 'latest_frame'), undefined);
  const reversed = interpretSemanticGoals(current(description, nominal, question, pronoun));
  assert.equal(field(reversed.participantOptions[0], 'nominal'), 'component');
  for (const extra of [
    ['@relation syntax.relation from=$clause to=$context_clause marker="that"'],
    ['@other syntax.clause form=declarative verb="shines" subject=$other_nominal', '@other_nominal syntax.nominal head="bulb"'],
  ]) {
    assert.deepEqual(interpretSemanticGoals(current(question, pronoun, description, nominal, ...extra)).participantOptions, []);
  }
});

test('a unique native temporal dependency offers local candidates without suppressing historical ones', () => {
  const input = current(
    '@instruction syntax.clause form=imperative verb="adjust" complement=$referent',
    '@referent syntax.nominal head="it"',
    '@context.syntax syntax.clause form=declarative verb="warms" subject=$component',
    '@component syntax.nominal head="radiator"',
    '@edge syntax.relation from=$instruction to=$context.syntax marker="after"',
  );
  const result = interpretSemanticGoals(input, { priorFrames: [previous] });
  const local = result.participantOptions.filter(option => field(option, 'source') === 'local');
  assert.equal(local.length, 1);
  assert.equal(field(local[0], 'nominal'), 'component');
  assert.equal(field(local[0], 'context_relation'), 'edge');
  const preference = preferenceByOption(result).get(local[0].id);
  assert.equal(field(preference, 'tier'), 'linked_local_context');
  assert.equal(field(preference, 'position'), undefined);
  assert.equal(field(preference, 'latest_frame'), undefined);
  assert.ok(result.participantOptions.some(option => field(option, 'source') === 'history'));
  assert.deepEqual(interpretSemanticGoals(result.circuit, { priorFrames: [previous] }).circuit.wires, result.circuit.wires);
  const forged = structuredClone(result.circuit.wires);
  forged.find(wire => wire.id === local[0].id).attrs.context_relation = ['$component'];
  assert.throws(() => interpretSemanticGoals(forged, { priorFrames: [previous] }), /replay/);
});

test('a conditional proform can use one sibling question as scoped context', () => {
  const question = '@question syntax.clause form=interrogative verb="leaks" subject=$container';
  const nominal = '@container syntax.nominal head="reservoir"';
  const action = '@instruction syntax.clause form=imperative verb="inspect" complement=$referent';
  const reference = '@referent syntax.nominal head="it"';
  const fragment = '@fragment syntax.clause form=fragment modifier="so"';
  const relation = '@condition syntax.relation from=$instruction to=$fragment marker="If"';
  const result = interpretSemanticGoals(current(question, nominal, action, reference, fragment, relation), { priorFrames: [previous] });
  const [option] = result.participantOptions.filter(row => field(row, 'source') === 'local');
  assert.equal(field(option, 'nominal'), 'container');
  assert.equal(field(option, 'context_relation'), 'condition');
  assert.equal(field(option, 'clause'), 'question');
  const site = result.circuit.get(field(option, 'site'));
  const slice = result.goalCircuits.find(circuit => circuit.get(field(site, 'goal')));
  assert.ok(slice.get('question'));
  assert.equal(slice.byType('sem.request_goal').length, 1);
  assert.equal(field(preferenceByOption(result).get(option.id), 'tier'), 'linked_local_context');

  const adversarial = [
    current(question, nominal, action, reference, fragment),
    current(question, nominal, action, reference, fragment, relation + ' attachment=ambiguous'),
    current(question, nominal, action, reference, fragment, relation + ' negation="not"'),
    current(question, nominal, action, reference, fragment, relation, '@alternative syntax.relation from=$question to=$fragment marker="when"'),
    current(question, nominal, action, reference, fragment.replace('"so"', '"otherwise"'), relation),
    current(question, nominal, action, reference, fragment, relation, '@another syntax.clause form=interrogative verb="works"'),
    current(question, nominal.replace('head="reservoir"', 'head="what"'), action, reference, fragment, relation),
  ];
  for (const input of adversarial) {
    const options = interpretSemanticGoals(input, { priorFrames: [previous] }).participantOptions;
    assert.ok(options.every(option => field(option, 'source') === 'history'));
  }
});
