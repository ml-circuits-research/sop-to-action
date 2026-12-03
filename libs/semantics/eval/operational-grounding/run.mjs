import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { attrFirst, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { createDialogueSemantics } from '../../src/dialogue.mjs';
import { checkContext, inspect, of, ordered } from '../dialogue-continuity/check.mjs';
import { entity, labels, panel, predicate, termPredicates } from './panel.mjs';
import { aliasNamespace, openFixture, rows, traceStore } from './store.mjs';

const reading = (text, lines) => ({
  text, parse: { status: 'parsed', candidateCount: 1, sop: lines.join('\n') + '\n' },
});
const opening = topic => reading('Describe ' + topic + '.', [
  '@describe syntax.clause form=imperative verb="Describe" complement=$entity',
  '@entity syntax.nominal head=' + JSON.stringify(topic),
]);

function followup(local, term, form, constraint, question = 'What') {
  const ofIt = form === 'of';
  const lines = [
    '@prior syntax.clause form=declarative verb="stopped" subject=$local',
    '@local syntax.nominal head=' + JSON.stringify(local),
    '@ask syntax.clause form=interrogative verb="is" subject=$property complement=$question',
    '@question syntax.nominal head=' + JSON.stringify(question),
    '@property syntax.nominal head=' + JSON.stringify(term) + ' dependent=' + (ofIt ? '"the"' : '"its"'),
    ...(ofIt ? [
      '@of syntax.relation from=$property to=$pronoun marker="of"',
      '@pronoun syntax.nominal head="it"',
    ] : []),
  ];
  const text = local + ' stopped. ' + question + ' is ' + (ofIt ? 'the ' + term + ' of it' : 'its ' + term) + '?';
  const input = reading(text, lines);
  if (constraint) {
    const slots = Object.entries(constraint).map(([key, id]) => key + '=' + JSON.stringify(entity(id)));
    input.relationConstraints = parseSop('@user.constraint relation.constraint property=$property ' + slots.join(' '));
  }
  return input;
}

const sameSet = (actual, expected, description) => assert.deepEqual(ordered(actual), ordered(expected), description);
const one = (wires, type) => {
  const matches = of(wires, type);
  assert.equal(matches.length, 1, 'one ' + type + ' wire');
  return matches[0];
};
const count = (map, key) => { map[key] = (map[key] ?? 0) + 1; };

function checkTurn(example, conversation, result, expected, calls) {
  const [topic, local, term, status, selected, supported = [], open = [], excluded = [], constraint] = expected;
  const { semantics } = result;
  const { candidates, mentions } = inspect(result, conversation);
  assert.equal(mentions.length, 1);
  const mention = mentions[0];
  const current = one(semantics.initial, 'turn.input');
  const field = attrFirst;
  sameSet(candidates.map(wire => [field(wire, 'origin'), field(wire, 'entity')]),
    [['dialogue_topic', topic], ['prior_mention', local]], 'all and only licensed semantic candidates');
  const expectCandidate = (wire, slot = 'candidate') => {
    const id = field(wire, slot);
    const candidate = candidates.find(option => option.id === id);
    assert.ok(candidate, slot + ' is an existing option');
    return field(candidate, 'entity');
  };
  const byId = new Map(semantics.wires.map(wire => [wire.id, wire]));
  const outputIds = new Set(semantics.outputs.map(wire => wire.id));
  const read = (id, type) => {
    const wire = byId.get(id);
    assert.equal(wire?.type, type, 'reference to ' + type);
    return wire;
  };
  const scope = one(semantics.wires, 'relation.scope');
  assert.equal(field(scope, 'turn'), current.id);
  assert.equal(field(scope, 'mention'), mention.id);
  assert.equal(field(scope, 'span'), field(mention, 'span'));
  sameSet(attrValues(scope, 'candidate'), candidates.map(wire => wire.id), 'scope preserves every candidate');
  const role = one(semantics.wires, 'relation.role');
  assert.equal(field(role, 'scope'), scope.id);
  assert.equal(field(role, 'term'), term);
  const property = read(field(role, 'property'), 'syntax.nominal');
  const roleSpan = read(field(role, 'span'), 'turn.lexical_span');
  assert.equal(field(roleSpan, 'turn'), current.id);
  assert.equal(field(roleSpan, 'source'), property.id);
  assert.equal(field(roleSpan, 'field'), 'head');
  const text = field(current, 'text');
  assert.equal(text.slice(Number(field(roleSpan, 'start')), Number(field(roleSpan, 'end'))), term);
  const site = read(field(role, 'site'), 'sem.reference_site');
  assert.equal(field(site, 'mention'), mention.id);
  assert.equal(field(site, 'binding'), example.form === 'of' ? 'prepositional_object' : 'possessive_role');
  assert.ok(outputIds.has(role.id), 'role reaches the canonical next-stage output');

  const decisions = of(semantics.outputs, 'relation.result');
  sameSet([...new Set(decisions.map(wire => field(wire, 'status')))], [status], 'evidence decision status');
  const selection = decisions.filter(wire => field(wire, 'selected') !== undefined);
  assert.deepEqual(selection.map(wire => expectCandidate(wire, 'selected')), selected ? [selected] : []);
  assert.ok(decisions.every(wire => field(wire, 'scope') === scope.id));
  const output = key => of(semantics.outputs, 'relation.' + key);
  for (const [type, expectedNames] of [['support', supported], ['open', open], ['excluded', excluded]]) {
    sameSet(output(type).map(wire => expectCandidate(wire)), expectedNames, type + ' options');
  }
  assert.equal(of(semantics.outputs, 'sem.reference').length, 0, 'an evidence assumption is provisional');

  const demanded = !['unlicensed_term', 'conflicting_constraint'].includes(status);
  const demand = demanded ? one(semantics.outputs, 'relation.demand') : null;
  const expectedPredicate = demand ? predicate(termPredicates[term]) : null;
  const expectedReads = demand && example.store !== false ? [topic, local] : [];
  const aliases = label => (labels[label] ?? []).filter(term => term.startsWith('Q')).map(entity);
  const ids = expectedReads.flatMap(label => aliases(label).length === 1 ? aliases(label) : []);
  sameSet(calls.filter(([method]) => method === 'resolve'),
    expectedReads.map(label => ['resolve', label, 2, aliasNamespace, 'prefix']), 'bounded lookups for exactly the scoped labels');
  sameSet(calls.filter(([method]) => method === 'neighbors').map(([method, iri, options]) => [
    method, iri, options.predicate, options.incoming ?? false, options.limit, options.source,
  ]), ids.map(id => ['neighbors', id, expectedPredicate, false, 17, 'wikidata5m']), 'bounded outgoing predicate reads');
  assert.ok(calls.every(([method]) => ['resolve', 'neighbors'].includes(method)), 'no generic knowledge reads');

  const positiveRows = rows.filter(row => ids.includes(row.subject) &&
    row.predicate === expectedPredicate && row.source === 'wikidata5m');
  const attestations = output('attested');
  const edgeIds = [];
  if (demand) {
    assert.equal(field(demand, 'role'), role.id);
    assert.equal(field(demand, 'scope'), scope.id);
    assert.equal(field(demand, 'predicate'), expectedPredicate);
    assert.equal(field(demand, 'namespace'), aliasNamespace);
    assert.equal(field(demand, 'source'), 'wikidata5m');
    sameSet(of(semantics.wires, 'relation.lookup').map(wire => expectCandidate(wire)), [topic, local],
      'instruction for every candidate even if store unavailable');
    for (const attestation of attestations) {
      assert.equal(field(attestation, 'demand'), demand.id);
      const receipt = read(field(attestation, 'receipt'), 'relation.receipt');
      const lookup = read(field(receipt, 'request'), 'relation.lookup');
      const candidate = expectCandidate(attestation);
      assert.equal(expectCandidate(lookup), candidate);
      assert.equal(field(lookup, 'demand'), demand.id);
      const edge = read(field(attestation, 'edge'), 'kb.edge');
      assert.ok(outputIds.has(edge.id), 'consulted evidence reaches canonical handoff');
      assert.ok(attrValues(receipt, 'edge').includes(edge.id));
      assert.equal(field(edge, 'subject'), field(receipt, 'subject'));
      assert.deepEqual(aliases(candidate), [field(edge, 'subject')]);
      assert.equal(field(edge, 'predicate'), expectedPredicate);
      assert.equal(field(edge, 'source'), 'wikidata5m');
      assert.equal(field(edge, 'object'), field(attestation, 'object'));
      assert.equal(field(edge, 'source_id'), positiveRows.find(row => row.id === edge.id)?.sourceId);
      edgeIds.push(edge.id);
    }
  } else {
    assert.equal(output('demand').length, 0);
    assert.equal(of(semantics.wires, 'relation.lookup').length, 0);
  }
  sameSet(edgeIds, positiveRows.map(row => row.id), 'exact source-qualified demanded path');
  sameSet(of(semantics.outputs, 'kb.edge').map(wire => wire.id), edgeIds,
    'only exact authorized evidence is materialized in the canonical output');
  for (const exclusion of output('excluded')) {
    const evidence = read(field(exclusion, 'evidence'), 'relation.attested');
    const input = read(field(exclusion, 'constraint'), 'relation.constraint');
    assert.equal(field(evidence, 'candidate'), field(exclusion, 'candidate'));
    assert.equal(field(evidence, 'object'), entity(constraint.forbid));
    assert.equal(field(input, 'forbid'), field(evidence, 'object'));
    assert.equal(field(input, 'property'), property.id);
  }
  for (const support of output('support')) {
    const evidence = read(field(support, 'evidence'), 'relation.attested');
    assert.equal(field(evidence, 'candidate'), field(support, 'candidate'));
    if (constraint?.require) assert.equal(field(evidence, 'object'), entity(constraint.require));
  }
  for (const decision of selection) {
    const proofs = attrValues(decision, 'proof').map(id => read(id, 'relation.support'));
    assert.ok(proofs.length);
    assert.ok(proofs.every(proof => field(proof, 'candidate') === field(decision, 'selected')));
  }
  // Read the sealed semantic circuit through its normal history interface.
  const archived = conversation.readCircuit(semantics.id);
  const retained = [scope, role, ...decisions, ...attestations, ...(demand ? [demand] : [])];
  for (const wire of retained) {
    const id = semantics.id + '.' + wire.id;
    const saved = conversation.resolve(id);
    assert.equal(saved?.type, wire.type);
    for (const slot of ['demand', 'role', 'scope', 'proof', 'edge']) {
      assert.ok(attrValues(saved, slot).every(ref => conversation.resolve(ref)),
        'archived ' + slot + ' references remain resolvable');
    }
    if (wire !== scope) assert.ok(archived.outputs.some(output => output.id === id), 'archived next-stage output');
  }
  return {
    status, selected, candidates: candidates.length, roles: 1, demands: Number(demanded),
    support: supported.length, open: open.length, excluded: excluded.length,
    alternatives: candidates.length - excluded.length - selection.length, attestations: attestations.length,
    labelReads: expectedReads.length, edgeReads: ids.length,
  };
}

function runBackend(store) {
  const traced = traceStore(store);
  const runtime = createDialogueSemantics({ knowledgeStore: traced.store });
  const unavailable = createDialogueSemantics({ knowledgeStore: null });
  const report = { conversations: 0, openings: 0, followups: 0, outcomes: {}, totals: {}, failures: [] };
  for (const example of panel) {
    const conversation = (example.store === false ? unavailable : runtime).createConversation(example.id);
    const earlier = [];
    report.conversations++;
    for (const [index, expected] of example.questions.entries()) {
      const [topic, local, term, , , , , , constraint] = expected;
      report.openings++;
      report.followups++;
      try {
        const start = traced.calls.length;
        const described = conversation.turn({ ...opening(topic), assistant: 'I can describe that.' });
        checkContext(described, earlier);
        assert.equal(traced.calls.length, start, 'introducing a topic does not query graph evidence');
        earlier.push(described.message, described.assistant);
        const result = conversation.turn(followup(local, term, example.form, constraint));
        checkContext(result, earlier);
        earlier.push(result.message);
        const observation = checkTurn(example, conversation, result, expected, traced.calls.slice(start));
        count(report.outcomes, observation.status);
        for (const [key, value] of Object.entries(observation)) {
          if (typeof value === 'number') report.totals[key] = (report.totals[key] ?? 0) + value;
        }
      } catch (error) {
        report.failures.push({ conversation: example.id, index, topic, local, term, error: error.message });
      }
    }
  }
  try {
    const conversation = runtime.createConversation('unsupported-question-word');
    conversation.turn(opening('Portugal'));
    const start = traced.calls.length;
    const unsupported = conversation.turn(followup('Sweden', 'capital', undefined, undefined, 'Who'));
    sameSet(inspect(unsupported, conversation).candidates.map(wire => attrFirst(wire, 'entity')),
      ['Portugal', 'Sweden'], 'syntax control preserves the ambiguous options');
    assert.equal(traced.calls.length, start, 'unlicensed question makes zero knowledge reads');
    assert.equal(of(unsupported.semantics.outputs, 'relation.demand').length, 0);
    assert.equal(of(unsupported.semantics.outputs, 'relation.result').length, 0);
    report.unsupportedControl = 'pass';
  } catch (error) {
    report.failures.push({ conversation: 'unsupported-question-word', error: error.message });
  } finally {
    runtime.close();
    unavailable.close();
  }
  return report;
}

export async function runOperationalGate() {
  const frozen = readFileSync(new URL('./panel.mjs', import.meta.url));
  const panelDigest = createHash('sha256').update(frozen).digest('hex');
  assert.equal(panelDigest, readFileSync(new URL('./panel.sha256', import.meta.url), 'utf8').trim());
  const fixture = await openFixture();
  try {
    return { panelDigest, sqlite: runBackend(fixture.disk), memory: runBackend(fixture.memory) };
  } finally {
    fixture.close();
  }
}

export function checkBrowserPack() {
  // Default resource discovery uses the installed browser pack in the runtime.
  const runtime = createDialogueSemantics();
  try {
    const conversation = runtime.createConversation('browser-installation');
    const examined = [];
    for (const [term, status, constraint, objects] of [
      ['capital', 'tie', undefined, ['Q597', 'Q1754']],
      ['capital', 'assumed', { forbid: 'Q597' }, ['Q597', 'Q1754']],
      ['currency', 'assumed', { require: 'Q122922' }, ['Q468474', 'Q4916', 'Q122922']],
      ['motto', 'no_positive_support', undefined, []],
    ]) {
      conversation.turn(opening('Portugal'));
      const result = conversation.turn(followup('Sweden', term, 'of', constraint));
      const output = result.semantics.outputs;
      const decision = one(output, 'relation.result');
      assert.equal(attrFirst(decision, 'status'), status);
      const expectedPredicate = predicate(termPredicates[term]);
      assert.equal(attrFirst(one(output, 'relation.demand'), 'predicate'), expectedPredicate);
      const edges = of(output, 'kb.edge');
      sameSet(edges.map(wire => attrFirst(wire, 'object')), objects.map(entity), 'installed snapshot objects');
      for (const edge of edges) {
        assert.equal(attrFirst(edge, 'predicate'), expectedPredicate);
        assert.equal(attrFirst(edge, 'source'), 'wikidata5m');
        assert.match(attrFirst(edge, 'source_id'), /^edges\.csv:[0-9]+$/u);
      }
      if (status === 'assumed') {
        const selected = output.find(wire => wire.id === attrFirst(decision, 'selected'));
        assert.equal(attrFirst(selected, 'entity'), 'Sweden');
      }
      examined.push({ term, status, edges: edges.map(wire => attrFirst(wire, 'source_id')) });
    }
    return examined;
  } finally {
    runtime.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  assert.ok(process.argv.length <= 3 && process.argv.slice(2).every(arg => arg === '--browser'));
  const report = await runOperationalGate();
  if (process.argv.includes('--browser')) report.browser = checkBrowserPack();
  console.log(JSON.stringify(report, null, 2));
  assert.deepEqual(report.sqlite.failures, []);
  assert.deepEqual(report.sqlite, report.memory, 'indexed SQLite and memory parity');
}
