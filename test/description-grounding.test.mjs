import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { createSynthesizer } from '../src/index.mjs';

const records = parseSop([
  '@exact kb.record label="the origins of the Silk Road" relation=description value="Trade routes developed across several regions." source=fixture source_id="fixture:origins"',
  '@decoy kb.record label="the origins" relation=description value="Unrelated entry." source=fixture source_id="fixture:decoy"',
].join('\n'));

const syntax = [
  '@clause syntax.clause form=imperative verb="Tell" complement=$recipient',
  '@recipient syntax.nominal head="me"',
  '@about syntax.relation attachment=ambiguous marker="about" from=$clause to=$target',
  '@target syntax.nominal dependent="the" head="origins"',
  '@of syntax.relation marker="of" from=$target to=$subject',
  '@subject syntax.nominal dependent="the" dependent="Silk" head="Road"',
].join('\n');

test('an explicit descriptive imperative retrieves the complete qualified label and its evidence', async (t) => {
  const synth = await createSynthesizer({ storage: 'memory', records, nluReader: { name: 'description-fixture' } });
  t.after(() => synth.close());
  const session = synth.createSession();
  const text = 'Tell me about the origins of the Silk Road.';
  const turn = await session.turn(text, { syntaxSopOverride: syntax });
  const [goal] = turn.circuit.byType('plan.goal');
  const [result] = turn.circuit.byType('tool.result');
  assert.equal(attrFirst(goal, 'source'), 'clause');
  assert.equal(attrFirst(goal, 'label'), 'the origins of the Silk Road');
  const phrase = turn.circuit.get(attrFirst(goal, 'topic_phrase'));
  assert.equal(phrase.type, 'sem.tentative_nominal_phrase');
  assert.equal(attrFirst(phrase, 'governor'), 'about');
  assert.deepEqual(attrValues(result, 'evidence'), ['exact']);
  assert.equal(turn.reply, 'Trade routes developed across several regions.');

  // The same imperative tree may come from literal data after punctuation is discarded.
  const quoted = await session.turn('“' + text + '”', { syntaxSopOverride: syntax });
  assert.deepEqual(quoted.circuit.byType('plan.goal'), []);
  assert.deepEqual(quoted.circuit.byType('tool.lookup'), []);
  assert.equal(quoted.meta.status, 'unsupported');
});

function wrapperSyntax({ verb = 'Provide', wrapper = 'description', dependents = ['a'],
  recipient = false, withObject = false, subject = 'kinetic energy', article } = {}) {
  const subjectWords = subject.split(' ');
  const subjectHead = subjectWords.pop();
  const slots = (words) => words.map(word => ' dependent=' + JSON.stringify(word)).join('');
  return [
    '@clause syntax.clause form=imperative verb=' + JSON.stringify(verb)
      + (recipient ? ' complement=$recipient' : '') + (withObject ? '' : ' complement=$wrapper'),
    ...(recipient ? ['@recipient syntax.nominal head="me"'] : []),
    ...(withObject ? ['@with syntax.relation marker="with" from=$clause to=$wrapper'] : []),
    '@wrapper syntax.nominal head=' + JSON.stringify(wrapper) + slots(dependents),
    '@of syntax.relation marker="of" from=$wrapper to=$subject',
    '@subject syntax.nominal head=' + JSON.stringify(subjectHead) + slots(article ? [article, ...subjectWords] : subjectWords),
  ].join('\n');
}

const wrapperRecords = parseSop([
  '@description kb.record label="kinetic energy" relation=description value="Kinetic energy depends on motion. It is measured in joules. A moving object can transfer energy." source=fixture source_id="fixture:description"',
  '@definition kb.record label="kinetic energy" relation=kind_definition value="the energy that a body has by virtue of its motion" source=fixture source_id="fixture:definition"',
  '@same_gloss_one kb.record label="force" relation=kind_definition value="one common gloss" source=fixture source_id="fixture:sense-one"',
  '@same_gloss_two kb.record label="force" relation=kind_definition value="one common gloss" source=fixture source_id="fixture:sense-two"',
].join('\n'));

test('nominal definition requests select only authored glosses and export the evidence-backed wording', async (t) => {
  const synth = await createSynthesizer({ storage: 'memory', records: wrapperRecords, nluReader: { name: 'description-fixture' } });
  t.after(() => synth.close());
  const session = synth.createSession();
  const requests = [
    ['Give me a definition of kinetic energy.', { verb: 'Give', wrapper: 'definition', recipient: true }],
    ['Provide me with the definition of kinetic energy.', { wrapper: 'definition', dependents: ['the'], recipient: true, withObject: true }],
    ['Provide the definition of the kinetic energy.', { wrapper: 'definition', dependents: ['the'], article: 'the' }],
  ];
  for (const [text, options] of requests) {
    const turn = await session.turn(text, { syntaxSopOverride: wrapperSyntax(options) });
    const [goal] = turn.circuit.byType('plan.goal');
    const [artifact] = turn.circuit.byType('session.artifact').filter(wire => attrFirst(wire, 'text') === turn.reply).slice(-1);
    assert.equal(attrFirst(goal, 'source'), 'clause');
    assert.equal(attrFirst(goal, 'relation'), 'kind_definition');
    assert.equal(turn.reply, 'the energy that a body has by virtue of its motion');
    const [reply] = turn.circuit.byType('chat.reply');
    const result = turn.circuit.get(attrFirst(reply, 'source'));
    assert.deepEqual(attrValues(result, 'evidence'), ['definition']);
    assert.ok(turn.circuit.byType('plan.step').every(step => attrFirst(step, 'relation') === 'kind_definition'));
    assert.equal(attrFirst(artifact, 'kind'), 'definition');
    assert.equal(attrFirst(artifact, 'evidence_id'), result.id);
  }

  const multiple = await synth.createSession().turn('Provide a definition of force.', {
    syntaxSopOverride: wrapperSyntax({ wrapper: 'definition', subject: 'force' }),
  });
  assert.equal(multiple.meta.status, 'ambiguous');
  assert.deepEqual(multiple.circuit.byType('session.artifact'), []);
});

test('a brief description preserves its local policy and returns only checked sentences', async (t) => {
  const synth = await createSynthesizer({ storage: 'memory', records: wrapperRecords, nluReader: { name: 'description-fixture' } });
  t.after(() => synth.close());
  const text = 'Provide a brief description of kinetic energy.';
  const turn = await synth.createSession().turn(text, { syntaxSopOverride: wrapperSyntax({ dependents: ['a', 'brief'] }) });
  const [goal] = turn.circuit.byType('plan.artifact_goal');
  const [bound] = turn.circuit.byType('plan.output_bound');
  assert.equal(attrFirst(goal, 'artifact'), 'description');
  assert.equal(attrFirst(goal, 'object'), 'wrapper');
  assert.equal(attrFirst(bound, 'source'), 'wrapper');
  assert.equal(attrFirst(bound, 'policy'), 'description.length_brief');
  assert.equal(attrFirst(bound, 'min'), '1');
  assert.equal(attrFirst(bound, 'max'), '2');
  assert.equal(turn.reply, 'Kinetic energy depends on motion. It is measured in joules.');
  assert.equal(attrFirst(turn.circuit.byType('session.artifact')[0], 'kind'), 'description');
});

test('nominal information scope preserves unsupported modifiers, supplemental work, and missing evidence', async (t) => {
  const synth = await createSynthesizer({ storage: 'memory', records: wrapperRecords, nluReader: { name: 'description-fixture' } });
  t.after(() => synth.close());
  const brief = wrapperSyntax({ dependents: ['a', 'brief'] });
  const unsupported = [
    ['Provide me with the extended definition of kinetic energy.',
      wrapperSyntax({ wrapper: 'definition', dependents: ['the', 'extended'], recipient: true, withObject: true })],
    ['Provide a brief description of kinetic energy in exactly eight words.',
      [brief, '@count syntax.nominal dependent="exactly" dependent="eight" head="words"',
        '@limit syntax.relation marker="in" from=$wrapper to=$count'].join('\n')],
    ['“Provide a brief description of kinetic energy.”', brief],
    ['Provide a summary of kinetic energy.', wrapperSyntax({ wrapper: 'summary' })],
  ];
  for (const [text, syntax] of unsupported) {
    const turn = await synth.createSession().turn(text, { syntaxSopOverride: syntax });
    assert.equal(turn.meta.status, 'unsupported', text);
    assert.deepEqual(turn.circuit.byType('tool.lookup'), [], text);
  }
  const missing = await synth.createSession().turn('Provide a brief description of conformal inference.', {
    syntaxSopOverride: wrapperSyntax({ dependents: ['a', 'brief'], subject: 'conformal inference' }),
  });
  assert.equal(missing.meta.status, 'missing');
  assert.deepEqual(missing.circuit.byType('session.artifact'), []);
});

test('nested topic qualifiers preserve the source phrase across directives and bounded requests', async (t) => {
  const body = [
    '@topic syntax.nominal dependent="the" head="instruments"',
    '@outer_of syntax.relation marker="of" from=$topic to=$voyages',
    '@voyages syntax.nominal dependent="the" head="voyages"',
    '@of syntax.relation marker="of" from=$voyages to=$explorer',
    '@explorer syntax.nominal dependent="Zheng" head="He"',
  ].join('\n');
  const label = 'the instruments of the  voyages of Zheng He';
  const value = 'The voyages used navigational instruments. Compasses helped sailors maintain their direction.';
  const scopedControls = [
    ['in', 'German', 'head="German"'],
    ['for', 'children', 'head="children"'],
    ['in', 'three sentences', 'dependent="three" head="sentences"'],
    ['from', 'Reuters', 'head="Reuters"'],
    ['from', 'China', 'head="China"'],
  ];
  const facts = parseSop([
    '@complete kb.record label=' + JSON.stringify(label) + ' relation=description value=' + JSON.stringify(value)
      + ' source=fixture source_id="fixture:complete"',
    '@short kb.record label="the instruments" relation=description value="Unrelated catalog entry." source=fixture source_id="fixture:short"',
    ...scopedControls.map(([marker, text], index) =>
      '@decoy.' + index + ' kb.record label=' + JSON.stringify(label + ' ' + marker + ' ' + text)
      + ' relation=description value="Unsupported instruction folded into a title." source=fixture source_id="fixture:decoy"'),
  ].join('\n'));
  const synth = await createSynthesizer({ storage: 'memory', records: facts, nluReader: { name: 'description-fixture' } });
  t.after(() => synth.close());
  const imperative = '@clause syntax.clause form=imperative verb="Describe" complement=$topic';
  const modal = [
    '@clause syntax.clause form=interrogative auxiliary="Could" verb="describe" subject=$listener complement=$topic',
    '@listener syntax.nominal head="you"',
  ].join('\n');
  const wrapper = [
    '@clause syntax.clause form=imperative verb="Provide" complement=$artifact',
    '@artifact syntax.nominal dependent="a" dependent="brief" head="description"',
    '@link syntax.relation marker="of" from=$artifact to=$topic',
  ].join('\n');
  for (const [opening, syntax, punct, goalType, field] of [
    ['Describe', imperative, '.', 'plan.goal', 'topic_phrase'],
    ['Could you describe', modal, '?', 'plan.goal', 'topic_phrase'],
    ['Provide a brief description of', wrapper, '.', 'plan.description_subject', 'phrase'],
  ]) {
    const text = opening + ' ' + label + punct;
    const turn = await synth.createSession().turn(text, { syntaxSopOverride: syntax + '\n' + body });
    const [goal] = turn.circuit.byType(goalType);
    assert.equal(turn.reply, value, text);
    assert.equal(attrFirst(goal, 'label'), label);
    const phrase = turn.circuit.get(attrFirst(goal, field));
    const offsets = [Number(attrFirst(phrase, 'start')), Number(attrFirst(phrase, 'end'))];
    assert.equal(text.slice(...offsets), label);
    assert.deepEqual(attrValues(phrase, 'relation'), ['outer_of', 'of']);
  }
  for (const [marker, extra, nominal] of scopedControls) {
    const text = 'Describe ' + label + ' ' + marker + ' ' + extra + '.';
    const syntax = [imperative, body, '@extra syntax.nominal ' + nominal,
      '@obligation syntax.relation marker=' + JSON.stringify(marker) + ' from=$topic to=$extra'].join('\n');
    const turn = await synth.createSession().turn(text, { syntaxSopOverride: syntax });
    assert.equal(turn.meta.status, 'unsupported', text);
    assert.deepEqual(turn.circuit.byType('tool.lookup'), [], text);
  }
  for (const [text, syntax] of [
    ['Describe ' + label + ' in German.', imperative + '\n' + body],
    ['Describe ' + label + '.', imperative + '\n' + body.replace('@outer_of syntax.relation marker="of"', '@outer_of syntax.relation attachment=ambiguous marker="of"')],
    ['Describe ' + label.replace('Zheng He', 'it') + '.', imperative + '\n' + body.replace('dependent="Zheng" head="He"', 'head="it"')],
  ]) {
    const turn = await synth.createSession().turn(text, { syntaxSopOverride: syntax });
    assert.equal(turn.meta.status, 'unsupported', text);
    assert.deepEqual(turn.circuit.byType('tool.lookup'), [], text);
  }
});

test('an in-qualifier needs graph evidence for its exact geographic argument', async (t) => {
  const namespace = 'http://www.wikidata.org/entity/';
  const france = namespace + 'Q142';
  const german = namespace + 'Q188';
  const predicate = ' predicate="http://www.wikidata.org/prop/direct/P31"';
  const edge = (id, entity, category) => '@' + id + ' kb.edge subject=' + JSON.stringify(entity) + predicate
    + ' object=' + JSON.stringify(namespace + category) + ' source=wikidata5m source_id="fixture:' + id + '"';
  const label = 'the history of canals in ';
  const facts = parseSop([
    '@place kb.record label="' + label + 'France" relation=description value="French canals once carried people and goods." source=fixture source_id="fixture:france"',
    '@language kb.record label="' + label + 'German" relation=description value="This does not provide a German-language answer." source=fixture source_id="fixture:german"',
  ].join('\n'));
  const synth = await createSynthesizer({
    storage: 'memory', records: facts, nluReader: { name: 'description-fixture' },
    aliases: [[france, 'France', true], [german, 'German', true]],
    edges: parseSop([edge('country', france, 'Q6256'), edge('language', german, 'Q34770')].join('\n')),
  });
  t.after(() => synth.close());
  const request = (name) => [
    '@clause syntax.clause form=imperative verb="Describe" complement=$topic',
    '@topic syntax.nominal dependent="the" head="history"',
    '@of syntax.relation marker="of" from=$topic to=$canals',
    '@canals syntax.nominal head="canals"',
    '@in syntax.relation marker="in" from=$canals to=$location',
    '@location syntax.nominal head=' + JSON.stringify(name),
  ].join('\n');
  const valid = await synth.createSession().turn('Describe ' + label + 'France.', { syntaxSopOverride: request('France') });
  const [goal] = valid.circuit.byType('plan.goal');
  assert.equal(valid.reply, 'French canals once carried people and goods.');
  assert.equal(attrFirst(goal, 'label'), label + 'France');
  const place = valid.circuit.get(attrFirst(goal, 'topic_place'));
  const scope = valid.circuit.get(attrFirst(place, 'scope'));
  assert.equal(attrFirst(scope, 'edge'), 'in');
  assert.equal(attrFirst(scope, 'phrase'), attrFirst(goal, 'topic_phrase'));
  const argument = valid.circuit.get(attrFirst(scope, 'argument'));
  assert.equal(attrFirst(argument, 'text'), 'France');
  const result = valid.circuit.get(attrFirst(place, 'result'));
  assert.deepEqual(attrValues(result, 'evidence'), ['country']);

  const invalid = await synth.createSession().turn('Describe ' + label + 'German.', { syntaxSopOverride: request('German') });
  assert.ok(invalid.circuit.byType('ground.path_result').some(wire => attrValues(wire, 'evidence').includes('language')));
  assert.deepEqual(invalid.circuit.byType('ground.place_qualified'), []);
  assert.deepEqual(invalid.circuit.byType('tool.lookup'), []);
  assert.equal(invalid.meta.status, 'unsupported');
});
