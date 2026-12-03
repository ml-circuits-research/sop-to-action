import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { parseSop, attrFirst as field, formatSop, readVal } from '../../../kernel/src/sop.mjs';
import { projectNativeRelationEvidence } from '../../../semantics/src/index.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../../planning/src/index.mjs';
import { lowerNativeRefinement } from '../../../lowering/src/index.mjs';
import { executeNativeObservations } from '../../../execution/src/index.mjs';
import { realizeNativeObservations } from '../../src/native-observations.mjs';
import { projectResponseMode } from './project.mjs';

const panel = parseSop(readFileSync(new URL('./panel.sop', import.meta.url), 'utf8'));
const policy = parseSop(readFileSync(new URL('../../../../knowledge/stages/response-modes/catalog.sop', import.meta.url), 'utf8'));
const sources = parseSop(readFileSync(new URL('./verification-sources.sop', import.meta.url), 'utf8'));
const premises = parseSop(readFileSync(new URL('./analogy-premises.sop', import.meta.url), 'utf8'));
const panelPolicy = [...policy, ...sources, ...premises];
const strict = 'response.strict';
const metaphorical = 'response.metaphorical';

function observationFixture(edges) {
  const country = 'http://www.wikidata.org/entity/Q999001';
  const city = 'http://www.wikidata.org/entity/Q999002';
  const knowledgeStore = openKnowledgeStore({ storage: 'memory', edges,
    aliases: [[country, 'Country Alpha'], [city, 'First City']] });
  try {
    const syntax = parseSop(`
@question syntax.clause form=interrogative verb="is" subject=$property complement=$what
@property syntax.nominal head="capital"
@what syntax.nominal head="What"
@country syntax.nominal head="Country Alpha"
@of syntax.relation from=$property to=$country marker="of"`);
    const a2 = projectNativeRelationEvidence(syntax, { knowledgeStore });
    const a3 = preserveSemanticGoals(a2.circuit);
    const a4 = refinePlanningGoals(a3.circuit);
    const a5 = lowerNativeRefinement(a4.circuit);
    return executeNativeObservations(a5.circuit).circuit;
  } finally {
    knowledgeStore.close();
  }
}

function assertClosed(result, original = []) {
  assert.deepEqual(result.circuit.wires.slice(0, original.length), original);
  const newWires = result.circuit.wires.slice(original.length);
  assert.ok(newWires.every(wire => wire.type !== 'kb.edge'));
  for (const wire of newWires) {
    for (const token of Object.values(wire.attrs).flat()) {
      const { kind, v } = readVal(token);
      if (kind === 'ref') assert.ok(result.circuit.get(v), wire.id + ' refers to missing ' + v);
    }
  }
}

const pending = observationFixture([]);
const exact = observationFixture(parseSop(`
@fixture.capital kb.edge subject="http://www.wikidata.org/entity/Q999001"
  predicate="http://www.wikidata.org/prop/direct/P36" object="http://www.wikidata.org/entity/Q999002"
  source=wikidata5m source_id="fixture:capital"`));
const labelStore = { displayLabel: iri => new Map([
  ['http://www.wikidata.org/entity/Q999001', 'Country Alpha'],
  ['http://www.wikidata.org/entity/Q999002', 'First City'],
]).get(iri) };
const pendingNative = realizeNativeObservations(pending, { knowledgeStore: labelStore });
assert.equal(pendingNative.status, 'pending');

const rows = panel.map(request => {
  const observations = request.id === 'F06' ? pending : undefined;
  const options = { observations, labelStore, policy: panelPolicy };
  const baseline = projectResponseMode(request, strict, options);
  const candidate = projectResponseMode(request, metaphorical, options);
  assert.notEqual(baseline.text, candidate.text);
  assert.equal(field(baseline.segment, 'epistemic'), 'unresolved');
  for (const result of [baseline, candidate]) {
    assertClosed(result, observations ? pendingNative.circuit.wires : []);
    assert.equal(field(result.segment, 'source'), request.id);
    const route = result.circuit.get(field(result.segment, 'route'));
    assert.equal(field(route, 'template'), field(result.segment, 'template'));
    assert.equal(field(route, 'mode'), result === baseline ? strict : metaphorical);
    assert.equal(field(route, 'input_type'), request.type);
    assert.equal(field(route, 'status'), field(request, 'status'));
    assert.equal(field(result.segment, 'native_reply'), observations ? pendingNative.reply.id : undefined);
  }
  const epistemic = field(candidate.segment, 'epistemic');
  if (request.type === 'cnl.response_factual') {
    assert.equal(epistemic, 'unresolved');
    assert.ok(baseline.text.includes(field(request, 'request')));
    assert.ok(candidate.text.includes(field(request, 'request')));
    const routeSource = candidate.circuit.get(field(request, 'verification'));
    assert.ok(candidate.text.includes(field(routeSource, 'label')));
    assert.equal(field(candidate.segment, 'witness'), routeSource.id);
    assert.match(field(routeSource, 'origin'), /^fixture:/);
    assert.ok(!candidate.text.includes('First City'));
  } else if (request.type === 'cnl.response_analogy') {
    assert.equal(epistemic, 'hypothetical');
    assert.match(candidate.text, /^Hypothetical analogy\./);
    const premise = candidate.circuit.get(field(request, 'premise'));
    assert.ok(candidate.text.includes(field(premise, 'limit')));
    assert.equal(field(candidate.segment, 'witness'), premise.id);
    assert.match(field(premise, 'origin'), /^fixture:/);
  } else {
    assert.equal(epistemic, 'invented');
    assert.match(candidate.text, /^(Fiction|Invented line)\./);
    if (request.type === 'cnl.response_theme') {
      assert.ok(candidate.text.includes(field(request, 'theme')));
    } else {
      assert.ok(candidate.text.includes(field(request, 'actor')));
      assert.ok(candidate.text.includes(field(request, 'event')));
      assert.ok(candidate.text.includes(field(request, 'place')));
      assert.ok(candidate.text.includes(field(request, field(request, 'status') === 'single_line' ? 'image' : 'outcome')));
    }
  }
  return { id: request.id, request: field(request, 'request'), strict: baseline.text, metaphorical: candidate.text, epistemic };
});

const grounded = realizeNativeObservations(exact, { knowledgeStore: labelStore });
assert.equal(grounded.status, 'projected');
assert.match(grounded.text, /First City/);
for (const mode of [strict, metaphorical]) {
  const output = projectResponseMode(panel.at(-1), mode, { observations: exact, labelStore, policy: panelPolicy });
  assert.equal(output.text, grounded.text);
  assert.equal(output.segment, undefined);
  assert.deepEqual(output.circuit.wires, grounded.circuit.wires);
}
assert.throws(() => projectResponseMode(panel.at(-1), metaphorical, { observations: exact.wires.slice(0, -1), policy: panelPolicy }));

const [noTheme, noRoute] = parseSop(`
@pending.theme cnl.response_theme status=pending request="Write me something."
@pending.fact cnl.response_factual status=open request="Who owned the parcel in 1912?"`);
for (const request of [noTheme, noRoute]) {
  const strictOutput = projectResponseMode(request, strict);
  const metaphoricalOutput = projectResponseMode(request, metaphorical);
  assert.equal(strictOutput.text, metaphoricalOutput.text);
  assert.equal(field(metaphoricalOutput.segment, 'epistemic'), 'unresolved');
  assert.equal(field(metaphoricalOutput.segment, 'witness'), undefined);
  assertClosed(metaphoricalOutput);
  rows.push({ id: request.id, request: field(request, 'request'), strict: strictOutput.text,
    metaphorical: metaphoricalOutput.text, epistemic: 'unresolved' });
}
assert.throws(() => projectResponseMode(panel.at(-1), metaphorical, { policy }), /dangling-ref/);

const transfer = parseSop(`
@transfer cnl.response_analogy status=tentative request="Could a rehearsal be a pencil sketch?"
  target="A rehearsal" comparison="a pencil sketch" premise=$transfer.premise`)[0];
const transferPremise = parseSop(`
@transfer.premise cnl.response_analogy_premise target_process="People try a sequence"
  comparison_process="marks can be erased" limit="the freedom to revise" origin="fixture:transfer"
`)[0];
const transferPolicy = [...policy, transferPremise];
assert.throws(() => projectResponseMode(transfer, metaphorical, { policy: transferPolicy }), /matching route/);
const alternative = parseSop(`
@transfer.template cnl.response_template epistemic=hypothetical bind.limit=premise.limit pattern="Tentative illustration. {target} resembles {comparison} in {limit}."
@transfer.route cnl.response_route mode=$response.metaphorical input_type=cnl.response_analogy status=tentative template=$transfer.template`);
const transferred = projectResponseMode(transfer, metaphorical, { policy: [...transferPolicy, ...alternative] });
assertClosed(transferred);
assert.equal(transferred.text, 'Tentative illustration. A rehearsal resembles a pencil sketch in the freedom to revise.');
assert.throws(() => projectResponseMode(transfer, metaphorical, { policy: [...transferPolicy, alternative[1]] }), /dangling-ref/);
assert.throws(() => projectResponseMode(transfer, metaphorical, {
  policy: [...transferPolicy, ...alternative, { ...alternative[1], id: 'competing.route' }],
}), /matching route/);
assert.throws(() => projectResponseMode(transfer, metaphorical, { policy: [...transferPolicy, ...alternative, ...exact.byType('kb.edge')] }),
  /unexpected policy wire type/);

const blind = rows.map(({ id, request, strict, metaphorical }) => {
  const swap = createHash('sha256').update(id).digest()[0] % 2;
  return { id, request, A: swap ? metaphorical : strict, B: swap ? strict : metaphorical,
    key: swap ? { A: 'metaphorical', B: 'strict' } : { A: 'strict', B: 'metaphorical' } };
});
const [packet] = process.argv.slice(2);
if (packet) {
  writeFileSync(packet, JSON.stringify(blind.map(({ key, ...row }) => row), null, 2) + '\n');
  writeFileSync(packet + '.key', JSON.stringify(blind.map(({ id, key }) => ({ id, ...key })), null, 2) + '\n');
}
console.log(JSON.stringify({
  policySha256: createHash('sha256').update(formatSop(panelPolicy)).digest('hex'),
  cases: rows.length, groundedControls: 2, pendingNativeControls: 2, unlicensedAssertions: 0,
  epistemicCounts: Object.fromEntries([...new Set(rows.map(row => row.epistemic))]
    .map(mark => [mark, rows.filter(row => row.epistemic === mark).length])),
  dataOnlyTransfer: true, rows,
}, null, 2));
