import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst as field, attrValues, parseSop, writeVal } from '../../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../../../semantics/src/dialogue.mjs';
import { entity, predicate, termPredicates } from '../../../semantics/eval/operational-grounding/panel.mjs';
import { openFixture } from '../../../semantics/eval/operational-grounding/store.mjs';
import { admitPlanningArguments } from '../../src/argument-admission.mjs';

const reading = (text, syntax) => ({ text, parse: { sop: syntax.join('\n'), status: 'parsed', candidateCount: 1 } });
const opening = topic => reading('Describe ' + topic + '.', [
  '@describe syntax.clause form=imperative verb="Describe" complement=$topic',
  '@topic syntax.nominal head=' + JSON.stringify(topic),
]);
const local = [
  '@prior syntax.clause form=declarative verb="stopped" subject=$local',
  '@local syntax.nominal head="Sweden"',
];
const question = ({ id, term, form = 'possessive', interrogative = 'What' }) => ({
  text: interrogative + ' is ' + (form === 'of' ? 'the ' + term + ' of it' : 'its ' + term) + '?',
  syntax: [
    '@ask.' + id + ' syntax.clause form=interrogative verb="is" subject=$property.' + id + ' complement=$question.' + id,
    '@question.' + id + ' syntax.nominal head=' + JSON.stringify(interrogative),
    '@property.' + id + ' syntax.nominal head=' + JSON.stringify(term) + ' dependent="' + (form === 'of' ? 'the' : 'its') + '"',
    ...(form === 'of' ? [
      '@of.' + id + ' syntax.relation marker="of" from=$property.' + id + ' to=$pronoun.' + id,
      '@pronoun.' + id + ' syntax.nominal head="it"',
    ] : []),
  ],
});
const cases = {
  currency: { id: 'currency', term: 'currency' },
  capital: { id: 'capital', term: 'capital' },
  language: { id: 'language', term: 'official language', form: 'of' },
  motto: { id: 'motto', term: 'motto' },
};
const expectedPredicate = key => predicate(termPredicates[cases[key].term]);
const getRole = (run, key) => {
  const matches = run.semantics.outputs.filter(wire => wire.type === 'relation.role' && field(wire, 'term') === cases[key].term);
  assert.equal(matches.length, 1, 'a single canonical current role for ' + key);
  return matches[0];
};
const request = (id, role, property, use = 'read_only_lookup') =>
  parseSop('@' + id + ' plan.argument_request role=$' + role + ' predicate=' + JSON.stringify(property) + ' use=' + use);
const optionIds = (wire, slot = 'candidate') => attrValues(wire, slot).sort();
const allowed = graph => graph.byType('plan.argument_admission').filter(wire => field(wire, 'status') === 'admitted');

function replay(runtime, key, { topic = 'Portugal', questions = [cases.currency], constraint } = {}) {
  const conversation = runtime.createConversation(key);
  conversation.turn({ ...opening(topic), assistant: 'I can describe that.' });
  const saves = questions.map(question);
  const current = reading('Sweden stopped. ' + saves.map(saved => saved.text).join(' '),
    [...local, ...saves.flatMap(saved => saved.syntax)]);
  const turn = constraint ? { ...current, relationConstraints: parseSop(constraint) } : current;
  return conversation.turn(turn);
}

function admit(run, requests) {
  const semantic = run.semantics.wires;
  const original = structuredClone(semantic);
  const graph = admitPlanningArguments([...semantic, ...requests]);
  assert.deepEqual(semantic, original, 'planning leaves the canonical input untouched');
  for (const wire of run.semantics.outputs) {
    assert.deepEqual(graph.get(wire.id), wire, 'admission retains original semantic output and evidence');
  }
  assert.equal(graph.byType('sem.reference').length, 0, 'admission never turns an assumption into a binding');
  return graph;
}

function checkAdmitted(graph, requestId, role, expectedEntity) {
  const admitted = allowed(graph).filter(wire => field(wire, 'request') === requestId);
  assert.equal(admitted.length, 1, 'one admitted argument for the exact request');
  const [argument] = admitted;
  const task = graph.get(requestId);
  assert.equal(field(argument, 'role'), role.id);
  assert.equal(field(task, 'role'), role.id);
  const scope = graph.get(field(role, 'scope'));
  assert.equal(scope.type, 'relation.scope');
  assert.equal(field(argument, 'scope'), scope.id);
  assert.deepEqual(optionIds(argument), optionIds(scope), 'every original candidate remains visible');
  const candidate = graph.get(field(argument, 'selected'));
  assert.equal(candidate.type, 'sem.reference_candidate');
  assert.equal(field(candidate, 'mention'), field(scope, 'mention'));
  assert.ok(optionIds(scope).includes(candidate.id));
  assert.equal(field(argument, 'entity'), expectedEntity);
  assert.equal(field(argument, 'authority'), 'provisional');

  const receipts = attrValues(argument, 'evidence').map(id => graph.get(id));
  assert.equal(receipts.length, 1);
  const [result] = receipts;
  assert.equal(result.type, 'relation.result');
  assert.equal(field(result, 'status'), 'assumed');
  assert.equal(field(result, 'scope'), scope.id);
  assert.equal(field(result, 'selected'), candidate.id);
  const demand = graph.get(field(result, 'demand'));
  assert.equal(demand.type, 'relation.demand');
  assert.equal(field(demand, 'role'), role.id);
  assert.equal(field(demand, 'predicate'), field(task, 'predicate'));
  const proofs = optionIds(argument, 'proof');
  assert.ok(proofs.length > 0);
  assert.deepEqual(proofs, optionIds(result, 'proof'));
  for (const id of proofs) {
    const support = graph.get(id);
    assert.equal(support.type, 'relation.support');
    assert.equal(field(support, 'demand'), demand.id);
    assert.equal(field(support, 'candidate'), candidate.id);
    const attestation = graph.get(field(support, 'evidence'));
    assert.equal(attestation.type, 'relation.attested');
    assert.equal(field(attestation, 'demand'), demand.id);
    assert.equal(field(attestation, 'candidate'), candidate.id);
    const receipt = graph.get(field(attestation, 'receipt'));
    const lookup = graph.get(field(receipt, 'request'));
    assert.equal(lookup.type, 'relation.lookup');
    assert.equal(field(lookup, 'demand'), demand.id);
    assert.equal(field(lookup, 'candidate'), candidate.id);
    const edge = graph.get(field(attestation, 'edge'));
    assert.equal(edge.type, 'kb.edge');
    assert.equal(field(edge, 'subject'), expectedEntity);
    assert.equal(field(edge, 'predicate'), field(task, 'predicate'));
    assert.equal(field(edge, 'source'), field(demand, 'source'));
    assert.ok(field(edge, 'source_id'));
  }
  return argument;
}

function withheld(graph, requestId, reason, scope) {
  const observations = graph.byType('plan.argument_admission').filter(wire => field(wire, 'request') === requestId);
  assert.equal(observations.length, 1, 'one visible disposition per unadmitted request');
  const [wire] = observations;
  assert.equal(field(wire, 'reason'), reason);
  assert.ok(['pending', 'blocked'].includes(field(wire, 'status')));
  for (const slot of ['selected', 'entity', 'authority']) assert.equal(field(wire, slot), undefined);
  if (scope) {
    assert.equal(field(wire, 'scope'), scope.id);
    assert.deepEqual(optionIds(wire), optionIds(scope), 'the unadmitted request retains every original option');
  }
}

test('argument admission from the canonical dialogue output', async t => {
  const fixture = await openFixture();
  t.after(() => fixture.close());
  for (const [name, store] of Object.entries({ indexedSQLite: fixture.disk, memory: fixture.memory })) {
    await t.test(name, async sub => {
      const runtime = createDialogueSemantics({ knowledgeStore: store });
      const noStore = createDialogueSemantics({ knowledgeStore: null });
      sub.after(() => {
        runtime.close();
        noStore.close();
      });

      await sub.test('exact role, predicate and read-only use with retained alternatives', () => {
        const run = replay(runtime, 'currency');
        const role = getRole(run, 'currency');
        assert.equal(admit(run, []).byType('plan.argument_admission').length, 0, 'no demand means no admission');
        const graph = admit(run, [
          ...request('consume', role.id, expectedPredicate('currency')),
          ...request('effect', role.id, expectedPredicate('currency'), 'effect'),
          ...request('wrong_predicate', role.id, expectedPredicate('language')),
        ]);
        checkAdmitted(graph, 'consume', role, entity('Q45'));
        const scope = graph.get(field(role, 'scope'));
        withheld(graph, 'effect', 'unsupported_use', scope);
        withheld(graph, 'wrong_predicate', 'predicate_mismatch', scope);
        const override = parseSop('@caller.override plan.argument_policy use=effect authority=provisional');
        assert.throws(() => admitPlanningArguments([...run.semantics.wires,
          ...request('effect', role.id, expectedPredicate('currency'), 'effect'), ...override]), TypeError);
      });

      await sub.test('schema-invalid requests fail at entry and valid displaced roles are blocked', () => {
        const run = replay(runtime, 'request-validation', { questions: [cases.currency, cases.language] });
        const currency = getRole(run, 'currency');
        const language = getRole(run, 'language');
        const semantic = run.semantics.wires;
        const p = expectedPredicate('currency');
        const [malformed] = parseSop('@invalid plan.argument_request role=$' + currency.id + ' use=read_only_lookup');
        for (const invalid of [
          request('dangling', 'absent.role', p),
          request('wrong_type', 'turn.input', p),
          [malformed],
        ]) {
          assert.throws(() => admitPlanningArguments([...semantic, ...invalid]), {
            name: 'TypeError', message: /^Invalid planning argument circuit:/u,
          });
        }

        // Every reference still targets the declared type, but the role's
        // genuine site belongs to its original scope and cannot move with it.
        const displaced = structuredClone(currency);
        displaced.attrs.scope = [writeVal(field(language, 'scope'), 'ref')];
        const edited = semantic.map(wire => wire.id === currency.id ? displaced : wire);
        const graph = admitPlanningArguments([...edited, ...request('displaced', currency.id, p)]);
        withheld(graph, 'displaced', 'unowned_role');
      });

      await sub.test('same current syntax changes when the earlier topic loses evidence', () => {
        const fromPortugal = replay(runtime, 'currency-portugal');
        const fromDenmark = replay(runtime, 'currency-denmark', { topic: 'Denmark' });
        assert.deepEqual(fromPortugal.source.wires, fromDenmark.source.wires);
        const before = getRole(fromPortugal, 'currency');
        const after = getRole(fromDenmark, 'currency');
        checkAdmitted(admit(fromPortugal, request('one', before.id, expectedPredicate('currency'))), 'one', before, entity('Q45'));
        withheld(admit(fromDenmark, request('one', after.id, expectedPredicate('currency'))), 'one', 'no_positive_support');
      });

      await sub.test('an exact scoped exclusion changes a tie into a provisional argument', () => {
        const unresolved = replay(runtime, 'capital-tie', { questions: [cases.capital] });
        const resolved = replay(runtime, 'capital-forbid', {
          questions: [cases.capital],
          constraint: '@negative relation.constraint property=$property.capital forbid="' + entity('Q597') + '"',
        });
        assert.deepEqual(unresolved.source.wires, resolved.source.wires);
        const before = getRole(unresolved, 'capital');
        const after = getRole(resolved, 'capital');
        const tie = admit(unresolved, request('capital', before.id, expectedPredicate('capital')));
        withheld(tie, 'capital', 'tie', tie.get(field(before, 'scope')));
        const constrained = admit(resolved, request('capital', after.id, expectedPredicate('capital')));
        const selection = checkAdmitted(constrained, 'capital', after, entity('Q34'));
        const scope = constrained.get(field(after, 'scope'));
        const rejected = constrained.byType('relation.excluded').find(wire =>
          optionIds(scope).includes(field(wire, 'candidate')));
        assert.ok(rejected);
        assert.equal(field(constrained.get(field(rejected, 'candidate')), 'entity'), 'Portugal');
        assert.ok(optionIds(selection).includes(field(rejected, 'candidate')));
      });

      await sub.test('two scopes cannot exchange proof or share the other role candidate', () => {
        const run = replay(runtime, 'two-roles', { questions: [cases.currency, cases.language] });
        const currency = getRole(run, 'currency');
        const language = getRole(run, 'language');
        assert.notEqual(field(currency, 'scope'), field(language, 'scope'));
        const graph = admit(run, [
          ...request('currency', currency.id, expectedPredicate('currency')),
          ...request('language', language.id, expectedPredicate('language')),
          ...request('cross', currency.id, expectedPredicate('language')),
        ]);
        const first = checkAdmitted(graph, 'currency', currency, entity('Q45'));
        const second = checkAdmitted(graph, 'language', language, entity('Q34'));
        assert.ok(optionIds(first).every(id => !optionIds(second).includes(id)));
        withheld(graph, 'cross', 'predicate_mismatch');

        const constrained = replay(runtime, 'two-roles-forbid-one', {
          questions: [cases.currency, cases.language],
          constraint: '@negative relation.constraint property=$property.currency forbid="' + entity('Q4916') + '"',
        });
        const currencyAfter = getRole(constrained, 'currency');
        const languageAfter = getRole(constrained, 'language');
        const checked = admit(constrained, [
          ...request('currency', currencyAfter.id, expectedPredicate('currency')),
          ...request('language', languageAfter.id, expectedPredicate('language')),
        ]);
        withheld(checked, 'currency', 'no_positive_support');
        checkAdmitted(checked, 'language', languageAfter, entity('Q34'));
      });

      await sub.test('removing an edge or substituting another role proof fails closed', () => {
        const run = replay(runtime, 'altered-proof', { questions: [cases.currency, cases.language] });
        const currency = getRole(run, 'currency');
        const language = getRole(run, 'language');
        const requests = [
          ...request('currency', currency.id, expectedPredicate('currency')),
          ...request('language', language.id, expectedPredicate('language')),
        ];
        const graph = admit(run, requests);
        const target = checkAdmitted(graph, 'currency', currency, entity('Q45'));
        const other = checkAdmitted(graph, 'language', language, entity('Q34'));
        const resultId = field(target, 'evidence');
        const support = graph.get(field(target, 'proof'));
        const attested = graph.get(field(support, 'evidence'));
        const targetEdge = field(attested, 'edge');
        const semantic = run.semantics.wires;
        // These deliberate planning-boundary faults start from a passing
        // canonical circuit. The second role remains exactly as emitted.
        const result = structuredClone(graph.get(resultId));
        result.attrs.proof = [writeVal(field(other, 'proof'), 'ref')];
        for (const broken of [
          semantic.filter(wire => wire.id !== targetEdge),
          semantic.map(wire => wire.id === resultId ? result : wire),
        ]) {
          const checked = admitPlanningArguments([...broken, ...requests]);
          withheld(checked, 'currency', 'insufficient_or_conflicting_proof', graph.get(field(currency, 'scope')));
          checkAdmitted(checked, 'language', language, entity('Q34'));
        }
        const pending = admitPlanningArguments([...semantic.filter(wire => wire.id !== resultId), ...requests]);
        withheld(pending, 'currency', 'missing_evidence', graph.get(field(currency, 'scope')));
        checkAdmitted(pending, 'language', language, entity('Q34'));
      });

      await sub.test('ties, missing evidence, unavailable store and unlicensed syntax withhold', () => {
        for (const [key, runner, status] of [
          ['capital', runtime, 'tie'],
          ['motto', runtime, 'no_positive_support'],
          ['currency', noStore, 'unavailable'],
        ]) {
          const run = replay(runner, 'withhold-' + key, { questions: [cases[key]] });
          const role = getRole(run, key);
          assert.ok(run.semantics.outputs.some(wire => wire.type === 'relation.result' && field(wire, 'status') === status));
          const graph = admit(run, request('unresolved', role.id, expectedPredicate(key)));
          withheld(graph, 'unresolved', status, graph.get(field(role, 'scope')));
        }
        const unlicensed = replay(runtime, 'unlicensed', { questions: [{ ...cases.capital, interrogative: 'Who' }] });
        assert.equal(unlicensed.semantics.outputs.some(wire => wire.type === 'relation.role'), false);
        assert.equal(admit(unlicensed, []).byType('plan.argument_admission').length, 0);
        assert.throws(() => admit(unlicensed, request('unresolved', 'absent.role', expectedPredicate('capital'))),
          { name: 'TypeError', message: /^Invalid planning argument circuit:/u });
      });
    });
  }
});
