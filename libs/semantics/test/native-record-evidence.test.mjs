import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../knowledge/src/index.mjs';
import { interpretSemanticGoals, projectNativeRecordEvidence } from '../src/index.mjs';

const browser = new URL('../../../knowledge/data/browser.sqlite', import.meta.url);
const { makeWire } = new Circuit();
const record = (id, label, relation, value, source = 'test_release') => makeWire(id, 'kb.record', {
  label, relation, value, source, source_id: 'record:' + id,
}, { label: 'string', value: 'string', source_id: 'string' });

function reading(label, { id = 'q', selector = 'What', determiner, verb = 'is', inverse = false, clauseAttrs = '' } = {}) {
  return `
@${id} syntax.clause form=interrogative verb="${verb}" subject=$${id}.${inverse ? 'selector' : 'topic'} complement=$${id}.${inverse ? 'topic' : 'selector'} ${clauseAttrs}
@${id}.selector syntax.nominal head="${selector}"
@${id}.topic syntax.nominal head="${label}" ${determiner ? 'dependent="' + determiner + '"' : ''}`;
}

function interpret(source, options) {
  return interpretSemanticGoals(parseSop(source), options);
}

const scopeFor = (result, clause) => result.scopes.find(wire => field(wire, 'clause') === clause);

test('bounded record matches preserve distinct senses and exact source provenance without selecting a definition', t => {
  const a2 = interpret(reading('Bank'));
  const rows = [
    record('sense.bank.water', 'bank', 'kind_definition', 'Ground alongside a river.'),
    record('sense.bank.finance', 'bank', 'kind_definition', 'An institution that handles funds.'),
    record('bank.summary', 'Bank', 'description', 'A term used in several domains.', 'another_release'),
    record('unrelated.article', 'bank', 'article_text', 'Unbounded content.'),
  ];
  const store = openKnowledgeStore({ storage: 'memory', records: rows });
  t.after(() => store.close());
  const queries = [];
  const result = projectNativeRecordEvidence(a2.circuit, { knowledgeStore: {
    lookup(label, options) {
      queries.push([label, options]);
      return store.lookup(label, options);
    },
  } });
  assert.deepEqual(queries.map(([, options]) => options).sort((a, b) => a.relation.localeCompare(b.relation)), [
    { relation: 'description', limit: 5 }, { relation: 'kind_definition', limit: 5 },
  ]);
  const [scope] = result.scopes;
  assert.equal(field(scope, 'reading'), 'descriptive_alternative');
  assert.equal(field(scope, 'goal'), a2.roots[0].id);
  assert.equal(field(scope, 'demand'), a2.informationDemands[0].id);
  assert.deepEqual(result.records.map(wire => wire.id).sort(), rows.slice(0, 3).map(wire => wire.id).sort());
  assert.equal(result.evidence.length, 3);
  assert.ok(result.evidence.every(wire => field(wire, 'relevance') === 'unresolved'));
  for (const expected of rows.slice(0, 3)) assert.deepEqual(result.circuit.get(expected.id), expected);
  assert.deepEqual(result.circuit.wires.slice(0, a2.circuit.wires.length), a2.circuit.wires);
  assert.equal(result.circuit.byType('sem.request_goal').length, 1);
});

test('one exact record is evidence for a possible reading, even for an indefinite discourse noun', t => {
  const knowledgeStore = openKnowledgeStore({ storage: 'memory', records: [
    record('arithmetic.remainder', 'remainder', 'kind_definition', 'The quantity left over after division.'),
  ] });
  t.after(() => knowledgeStore.close());
  const result = projectNativeRecordEvidence(interpret(reading('remainder', { determiner: 'a' })).circuit, { knowledgeStore });
  assert.deepEqual(result.receipts.map(wire => field(wire, 'status')).sort(), ['matches', 'no_match']);
  assert.equal(result.evidence.length, 1);
  assert.equal(field(result.evidence[0], 'relevance'), 'unresolved');
  assert.equal(field(result.scopes[0], 'reading'), 'descriptive_alternative');
});

test('abstains on definite answer cues, ambiguous qualifiers, other demand shapes and unsupported clauses', () => {
  const unsupported = [
    reading('answer', { determiner: 'the' }), reading('remainder', { determiner: 'the' }),
    reading('bank') + '\n@qualifier syntax.relation from=$q.topic to=$place marker="by" attachment=ambiguous\n@place syntax.nominal head="river"',
    reading('bank') + '\n@qualifier syntax.relation from=$q to=$place marker="near"\n@place syntax.nominal head="river"',
    reading('bank', { selector: 'Where' }), reading('bank', { clauseAttrs: 'modifier="why"' }),
    reading('bank', { clauseAttrs: 'auxiliary="would"' }), reading('bank', { clauseAttrs: 'negation="not"' }),
    reading('bank', { verb: 'mean' }),
    reading('bank') + '\n@report syntax.clause form=declarative verb="said"\n@embedded syntax.relation from=$report to=$q marker="that"',
  ];
  for (const source of unsupported) {
    const result = projectNativeRecordEvidence(interpret(source).circuit, { knowledgeStore: {
      lookup() { assert.fail('unsupported shape triggered retrieval'); },
    } });
    assert.deepEqual(result.requests, [], source);
  }
});

test('independent current questions use their own topic slots and never borrow a qualified sibling', () => {
  const a2 = interpret(reading('mycelium', { id: 'fungus', inverse: true })
    + reading('bank', { id: 'finance', determiner: 'central' })
    + '\n@qualified syntax.relation from=$finance.topic to=$city marker="in"\n@city syntax.nominal head="Halewick"');
  const result = projectNativeRecordEvidence(a2.circuit);
  assert.equal(result.scopes.length, 1);
  assert.equal(field(scopeFor(result, 'fungus'), 'topic'), 'fungus.topic');
  assert.ok(result.requests.every(wire => field(wire, 'label') === 'mycelium'));
  assert.ok(result.receipts.every(wire => field(wire, 'status') === 'unavailable'));
  assert.deepEqual(result.evidence, []);
});

test('a sole retained same-goal participant option can witness a name and competing options stay unresolved', t => {
  const source = reading('they', { selector: 'Who', verb: 'are' }) + '\n@current dialogue.current position=3 speaker=user';
  const frame = (label, position) => ({
    id: 'frame-' + position, position, speaker: 'assistant',
    syntax: parseSop(`@mention syntax.clause form=declarative verb="appeared" subject=$name
@name syntax.nominal head="${label}"`),
  });
  const knowledgeStore = openKnowledgeStore({ storage: 'memory', records: [
    record('ada.description', 'Ada Lovelace', 'description', 'A mathematician.'),
  ] });
  t.after(() => knowledgeStore.close());
  const single = interpret(source, { priorFrames: [frame('Ada Lovelace', 1)] });
  const result = projectNativeRecordEvidence(single.circuit, { knowledgeStore });
  assert.equal(result.requests.length, 1);
  assert.equal(field(result.requests[0], 'origin'), 'history');
  assert.equal(field(result.requests[0], 'option'), single.participantOptions[0].id);
  assert.equal(field(result.requests[0], 'nominal'), field(single.participantOptions[0], 'nominal'));
  assert.equal(field(result.evidence[0], 'relevance'), 'unresolved');
  const competing = interpret(source, { priorFrames: [frame('Ada Lovelace', 1), frame('Grace Hopper', 2)] });
  assert.equal(competing.participantOptions.length, 2);
  assert.deepEqual(projectNativeRecordEvidence(competing.circuit, { knowledgeStore }).requests, []);
  assert.deepEqual(projectNativeRecordEvidence(interpret(source).circuit, { knowledgeStore }).requests, []);
});

test('a data-only frame and lookup policy can change the record relation', t => {
  const catalog = parseSop(`@authored sem.native_record_frame verb="is"
@authored.request sem.native_record_policy frame=$authored demand_kind=person question_head="who" relation=kind_definition`);
  const knowledgeStore = openKnowledgeStore({ storage: 'memory', records: [
    record('ada.description', 'Ada Lovelace', 'description', 'A mathematician.'),
    record('ada.kind', 'Ada Lovelace', 'kind_definition', 'An early contributor to computing.'),
  ] });
  t.after(() => knowledgeStore.close());
  const a2 = interpret(reading('Ada Lovelace', { selector: 'Who' }));
  const baseline = projectNativeRecordEvidence(a2.circuit, { knowledgeStore });
  const changed = projectNativeRecordEvidence(a2.circuit, { knowledgeStore, catalog });
  assert.deepEqual(baseline.records.map(wire => wire.id), ['ada.description']);
  assert.deepEqual(changed.records.map(wire => wire.id), ['ada.kind']);
  assert.equal(field(changed.requests[0], 'policy'), 'authored.request');
  assert.throws(() => projectNativeRecordEvidence(a2.circuit, {
    catalog: parseSop(`@authored sem.native_record_frame verb="is"
@bad sem.native_record_policy frame=$authored demand_kind=person question_head="who" relation=article_text`),
  }), /domain/u);
});

test('query and record limits, unavailable storage and mismatched records have explicit receipts', () => {
  const single = interpret(reading('bank')).circuit;
  const excessive = projectNativeRecordEvidence(single, { knowledgeStore: {
    lookup(label, { relation }) { return Array.from({ length: 5 }, (_, id) => record('many.' + id, label, relation, 'Value')); },
  } });
  assert.ok(excessive.receipts.every(wire => field(wire, 'status') === 'record_budget_exceeded'));
  assert.deepEqual(excessive.records, []);
  const wrong = projectNativeRecordEvidence(single, { knowledgeStore: {
    lookup() { return [record('wrong', 'other label', 'article_text', 'Wrong evidence')]; },
  } });
  assert.ok(wrong.receipts.every(wire => field(wire, 'status') === 'invalid_evidence'));
  assert.deepEqual(wrong.evidence, []);
  const offline = projectNativeRecordEvidence(single, { knowledgeStore: {
    lookup() { throw Error('closed'); },
  } });
  assert.ok(offline.receipts.every(wire => field(wire, 'status') === 'unavailable'));

  const source = Array.from({ length: 10 }, (_, i) => reading('topic ' + i, { id: 'q' + i })).join('\n');
  let calls = 0;
  const limited = projectNativeRecordEvidence(interpret(source).circuit, { knowledgeStore: {
    lookup() { calls++; return []; },
  } });
  assert.equal(calls, 16);
  assert.equal(limited.receipts.filter(wire => field(wire, 'status') === 'query_budget_exceeded').length, 4);
});

test('installed SQLite supplies actual description and kind records for a native topic', { skip: !existsSync(browser) }, t => {
  const knowledgeStore = openKnowledgeStore({ path: browser });
  t.after(() => knowledgeStore.close());
  const result = projectNativeRecordEvidence(interpret(reading('mycelium')).circuit, { knowledgeStore });
  assert.deepEqual(result.records.map(wire => field(wire, 'relation')).sort(), ['description', 'kind_definition']);
  assert.ok(result.records.every(wire => field(wire, 'source') && field(wire, 'source_id')));
  assert.ok(result.evidence.every(wire => field(wire, 'relevance') === 'unresolved'));
});

test('rejects an outcome that claims archived syntax as its current lookup clause', () => {
  const a2 = interpret(reading('they', { selector: 'Who', verb: 'are' }) + '\n@current dialogue.current position=2 speaker=user', {
    priorFrames: [{ id: 'history', position: 1, speaker: 'assistant', syntax: parseSop(
      '@mention syntax.clause form=declarative verb="appeared" subject=$person\n@person syntax.nominal head="Ada Lovelace"',
    ) }],
  });
  const archived = field(a2.participantOptions[0], 'clause');
  const forged = a2.circuit.wires.map(wire => wire.id === a2.outcome.id
    ? { ...wire, attrs: { ...wire.attrs, clause: [...wire.attrs.clause, '$' + archived] } } : wire);
  assert.throws(() => projectNativeRecordEvidence(forged, { knowledgeStore: {
    lookup() { assert.fail('cross-frame forged outcome reached storage'); },
  } }), /current clause inventory/u);
});

test('directive ports license literal topics while preserving typed demand, source and distinct senses', () => {
  const a2 = interpret(`
@define syntax.clause form=imperative verb="Define" complement=$technical
@technical syntax.nominal head="Cairn Field"
@describe syntax.clause form=imperative verb="Describe" complement=$site
@site syntax.nominal head="Ione Vault"
@tell syntax.clause form=imperative verb="Tell" complement=$recipient
@recipient syntax.nominal head="me"
@marked syntax.relation from=$tell to=$island marker="about"
@island syntax.nominal head="Tern Island"
`);
  const relationByLabel = new Map([
    ['Cairn Field', 'kind_definition'], ['Ione Vault', 'description'], ['Tern Island', 'description'],
  ]);
  const result = projectNativeRecordEvidence(a2.circuit, { knowledgeStore: {
    lookup(label, { relation }) {
      assert.equal(relation, relationByLabel.get(label));
      return [
        record(label.replaceAll(' ', '.') + '.first', label, relation, 'Same gloss', 'first_fixture'),
        record(label.replaceAll(' ', '.') + '.second', label, relation, 'Same gloss', 'second_fixture'),
      ];
    },
  } });
  assert.equal(result.directives.length, 3);
  assert.equal(result.scopes.length, 3);
  assert.equal(result.evidence.length, 6);
  assert.deepEqual(a2.informationDemands, []);
  for (const clause of ['define', 'describe', 'tell']) {
    const scope = scopeFor(result, clause);
    const demand = result.circuit.get(field(scope, 'demand'));
    assert.equal(demand.type, 'sem.native_record_directive');
    assert.equal(field(demand, 'clause'), clause);
    assert.equal(field(demand, 'goal'), field(scope, 'goal'));
    assert.equal(field(demand, 'owner'), field(scope, 'topic'));
    assert.equal(field(demand, 'relation'), clause === 'tell' ? 'marked' : undefined);
    const request = result.requests.find(wire => field(wire, 'scope') === scope.id);
    assert.equal(field(request, 'nominal'), field(demand, 'owner'));
    assert.equal(field(scope, 'reading'), 'descriptive_alternative');
    const observations = result.evidence.filter(wire => field(wire, 'request') === request.id);
    assert.equal(observations.length, 2);
    assert.ok(observations.every(wire => field(wire, 'relevance') === 'unresolved'));
    assert.deepEqual(new Set(observations.map(wire => field(result.circuit.get(field(wire, 'record')), 'source'))),
      new Set(['first_fixture', 'second_fixture']));
  }
});

test('directive policies abstain when native topic attachment, structure or ownership is unresolved', () => {
  const direct = (topic, attrs = '', nominal = '') => `
@q syntax.clause form=imperative verb="Explain" complement=$topic ${attrs}
@topic syntax.nominal head="${topic}" ${nominal}
`;
  const oblique = (attrs = '', recipient = 'me', extra = '') => `
@q syntax.clause form=imperative verb="Tell" complement=$recipient
@recipient syntax.nominal head="${recipient}"
@marked syntax.relation from=$q to=$topic marker="about" ${attrs}
@topic syntax.nominal head="Tern Island"
${extra}`;
  for (const source of [
    direct('it'), direct('more'), direct('answer', '', 'dependent="the"'), direct('ice', '', 'dependent="that"'),
    direct('ice', 'modifier="again"'), direct('ice', 'negation="not"'),
    direct('ice') + '@other syntax.clause form=declarative verb="appeared" subject=$topic',
    oblique('attachment=ambiguous'), oblique('', 'them'), oblique('negation="not"'),
    oblique('', 'me', '@other syntax.relation from=$q to=$other_topic marker="near"\n@other_topic syntax.nominal head="Tern"'),
    oblique('', 'me', '@other syntax.clause form=declarative verb="appeared" complement=$topic'),
  ]) {
    const result = projectNativeRecordEvidence(interpret(source).circuit, { knowledgeStore: {
      lookup() { assert.fail('a competing or unlicensed port triggered retrieval'); },
    } });
    assert.deepEqual(result.directives, [], source);
    assert.deepEqual(result.requests, [], source);
  }
});

test('an alternative SOP verb, recipient and marker alone can license a directive relation', () => {
  const source = `
@q syntax.clause form=imperative verb="Report" complement=$recipient
@recipient syntax.nominal head="Us"
@relation syntax.relation from=$q to=$topic marker="concerning"
@topic syntax.nominal head="Aster Reach"
`;
  const catalog = parseSop(`
@frame sem.native_record_directive_frame verb="report"
@port sem.native_record_topic_port port=oblique marker="concerning" recipient_head="us"
@policy sem.native_record_directive_policy frame=$frame port=$port relation=kind_definition
`);
  const a2 = interpret(source);
  assert.equal(projectNativeRecordEvidence(a2.circuit).directives.length, 0);
  const result = projectNativeRecordEvidence(a2.circuit, { catalog });
  assert.equal(result.directives.length, 1);
  assert.equal(field(result.directives[0], 'relation'), 'relation');
  assert.equal(field(result.requests[0], 'relation'), 'kind_definition');
  assert.equal(field(result.receipts[0], 'status'), 'unavailable');
  const removed = projectNativeRecordEvidence(interpret(source.replace('marker="concerning"', 'marker="near"')).circuit, { catalog });
  assert.equal(removed.requests.length, 0);
});

function wholeTopicQuestion(head, dependents, id = 'q') {
  return reading(head, { id }) + dependents.map(word => ' dependent=' + JSON.stringify(word)).join('');
}

test('whole topics use A1 dependent order, remove one leading article, and preserve distinct source observations', t => {
  const topics = [
    ['model', ['A', 'language'], 'language model'],
    ['theory', ['media', 'equation'], 'media equation theory'],
    ['analysis', ['multivariate'], 'multivariate analysis'],
    ['fields', ['mustering'], 'mustering fields'],
    ['Atelier', ['The', 'Étoile', 'Dune'], 'Étoile Dune Atelier'],
  ];
  const rows = topics.flatMap(([head, , label], i) => [
    record('full.' + i, label, 'description', 'An attributed record.', 'museum_fixture'),
    record('sense.' + i, label, 'kind_definition', 'A candidate definition.', 'lexical_fixture'),
    record('partial.' + i, head, 'description', 'An unrelated partial match.', 'decoy_fixture'),
  ]);
  const store = openKnowledgeStore({ storage: 'memory', records: rows });
  t.after(() => store.close());
  for (const [i, [head, dependents, label]] of topics.entries()) {
    const a2 = interpret(wholeTopicQuestion(head, dependents));
    const current = projectNativeRecordEvidence(a2.circuit, { knowledgeStore: store });
    assert.deepEqual(new Set(current.requests.map(wire => field(wire, 'label'))), new Set([label]));
    assert.deepEqual(new Set(current.records.map(wire => wire.id)), new Set(['full.' + i, 'sense.' + i]));
    assert.deepEqual(new Set(current.records.map(wire => field(wire, 'source'))), new Set(['museum_fixture', 'lexical_fixture']));
    assert.ok(current.evidence.every(wire => field(wire, 'relevance') === 'unresolved'));
    assert.ok(current.requests.every(wire => field(wire, 'nominal') === 'q.topic'));
  }
  const swapped = interpret(wholeTopicQuestion('theory', ['equation', 'media']));
  const reversed = projectNativeRecordEvidence(swapped.circuit, { knowledgeStore: store });
  assert.deepEqual(new Set(reversed.requests.map(wire => field(wire, 'label'))), new Set(['equation media theory']));
  assert.deepEqual(reversed.evidence, []);
  assert.ok(reversed.receipts.every(wire => field(wire, 'status') === 'no_match'));
});

test('whole topics reject nearby reference, possessive, degree, quantity and crossed-attachment shapes', () => {
  const cases = [
    wholeTopicQuestion('name', ['my']),
    wholeTopicQuestion('that', []),
    wholeTopicQuestion('---', ['Ambiguous']),
    wholeTopicQuestion('country', ['the', 'oldest']),
    wholeTopicQuestion('resorts', ['the', 'top', '6']),
    wholeTopicQuestion('guild', ['Ada’s']),
    wholeTopicQuestion('set', ['three']),
    wholeTopicQuestion('shore', ['those', 'island']),
    wholeTopicQuestion('theorem', ['the', 'central', 'limit'])
      + '\n@condition syntax.relation from=$q to=$context marker="in"\n@context syntax.nominal head="practice"',
    wholeTopicQuestion('analysis', ['multivariate'])
      + '\n@qualifier syntax.relation from=$q.topic to=$context marker="in" attachment=ambiguous\n@context syntax.nominal head="practice"',
    wholeTopicQuestion('model', ['language'])
      + '\n@sibling syntax.clause form=declarative verb="exists" subject=$q.topic',
  ];
  for (const source of cases) {
    const result = projectNativeRecordEvidence(interpret(source).circuit, { knowledgeStore: {
      lookup() { assert.fail('rejected whole topic queried a full or partial label'); },
    } });
    assert.deepEqual(result.requests, [], source);
    assert.deepEqual(result.evidence, [], source);
  }
});

test('SOP selects whole-topic relation, and removing exact source records leaves explicit no-match without head fallback', () => {
  const a2 = interpret(wholeTopicQuestion('Atlas', ['Quill', 'Sound']));
  const catalog = relation => parseSop(`
@frame sem.native_record_frame verb="is" topic_assembly=whole
@policy sem.native_record_policy frame=$frame demand_kind=value question_head="what" relation=${relation}
`);
  const queried = [];
  let rows = [];
  const knowledgeStore = { lookup(label, { relation }) {
    queried.push([label, relation]);
    return rows.filter(wire => field(wire, 'label') === label && field(wire, 'relation') === relation);
  } };
  for (const [relation, source] of [['description', 'atlas_release'], ['kind_definition', 'second_release']]) {
    rows = [
      record('exact', 'Quill Sound Atlas', relation, 'Stored content.', source),
      record('partial', 'Atlas', relation, 'An undesired partial result.'),
    ];
    const result = projectNativeRecordEvidence(a2.circuit, { catalog: catalog(relation), knowledgeStore });
    assert.deepEqual(queried.splice(0), [['Quill Sound Atlas', relation]]);
    assert.equal(field(result.records[0], 'source'), source);
    assert.equal(field(result.records[0], 'source_id'), 'record:exact');
    assert.equal(field(result.evidence[0], 'relevance'), 'unresolved');
    rows.shift();
    const missing = projectNativeRecordEvidence(a2.circuit, { catalog: catalog(relation), knowledgeStore });
    assert.deepEqual(queried.splice(0), [['Quill Sound Atlas', relation]]);
    assert.deepEqual(missing.records, []);
    assert.equal(field(missing.receipts[0], 'status'), 'no_match');
  }
  const disabled = catalog('description').map(wire => {
    const { topic_assembly, ...attrs } = wire.attrs;
    return { ...wire, attrs };
  });
  assert.deepEqual(projectNativeRecordEvidence(a2.circuit, { catalog: disabled, knowledgeStore }).requests, []);
  assert.deepEqual(queried, []);
});

test('whole topics remain scoped to each current question or native directive beside a retained frame', () => {
  const input = wholeTopicQuestion('Atlas', ['Quill', 'Sound'], 'left') + `
@tell syntax.clause form=imperative verb="Tell" complement=$recipient
@recipient syntax.nominal head="me"
@marked syntax.relation from=$tell to=$island marker="about"
@island syntax.nominal head="Atelier" dependent="Étoile" dependent="Dune"
@current dialogue.current speaker=user position=2
`;
  const a2 = interpret(input, { priorFrames: [{ id: 'prior', position: 1, speaker: 'user',
    syntax: parseSop(wholeTopicQuestion('Atlas', ['Other', 'Branch'], 'earlier')) }] });
  const result = projectNativeRecordEvidence(a2.circuit);
  assert.deepEqual(result.requests.map(wire => field(wire, 'label')).sort(),
    ['Quill Sound Atlas', 'Quill Sound Atlas', 'Étoile Dune Atelier']);
  for (const request of result.requests) {
    const scope = result.circuit.get(field(request, 'scope'));
    assert.equal(field(scope, 'topic'), field(request, 'nominal'));
    assert.equal(field(request, 'origin'), 'current');
    assert.equal(field(request, 'nominal'), field(scope, 'clause') === 'tell' ? 'island' : 'left.topic');
  }
  assert.equal(field(result.directives[0], 'relation'), 'marked');
});
