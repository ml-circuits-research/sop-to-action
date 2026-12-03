import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Circuit } from '../src/circuit.mjs';
import { inspectGraphPremises } from '../src/graph-rule-diagnostics.mjs';
import { parseGraphRules, runGraphProgram } from '../src/graph-rules.mjs';
import { parseSop } from '../src/sop.mjs';
import { SchemaValidator } from '../src/schema-validator.mjs';

const fixture = parseSop(`
@root fixture.root subject=$s lookup=$key
@rival fixture.entry owner=$other key=$key value="decoy"
@s fixture.subject
@other fixture.subject
`);

const source = `
@direct graph.rule stage=1
  when="fixture.root subject=?subject lookup=?key"
  when="fixture.entry owner=?subject key=?key value=?value"
  when="fixture.release owner=?subject version=?version"
  emit="fixture.observation ref.subject=?subject string.value=?value string.version=?version"
@alternative graph.rule
  when="fixture.root subject=?subject"
  when="fixture.fallback owner=?subject value=?value"
  emit="fixture.observation ref.subject=?subject string.value=?value"
@unrelated graph.rule when="fixture.root" emit="fixture.unrelated"
`;
const inspect = (wires, text = source, options) =>
  inspectGraphPremises(wires, parseGraphRules(text), 'fixture.observation', options);
const supportedBy = (producer, id) => producer.alternatives.filter(alternative =>
  alternative.matched.some(witness => witness.witness === id));

test('competing emit rules list minimal local premise patterns with their original evidence', () => {
  const snapshot = structuredClone(fixture);
  const result = inspect(fixture);
  assert.equal(result.complete, true);
  assert.deepEqual(result.producers.map(wire => wire.rule), ['alternative', 'direct']);
  const [fallback, direct] = result.producers;
  assert.deepEqual(supportedBy(fallback, 'root')[0].missing.map(row => row.type), ['fixture.fallback']);
  const [rooted] = supportedBy(direct, 'root');
  assert.deepEqual(rooted.missing.map(row => row.type), ['fixture.entry', 'fixture.release']);
  assert.equal(rooted.status, 'incomplete');
  assert.deepEqual(rooted.missing[0].bindings, { key: 'key', subject: 's' });
  assert.deepEqual(rooted.missing[0].unbound, ['value']);
  assert.deepEqual(rooted.output.unbound, ['value', 'version']);
  assert.ok(!rooted.matched.some(row => row.witness === 'rival'));
  assert.deepEqual(fixture, snapshot);
});

test('adding actual witnesses or changing SOP alone changes local support, without producing an observation', () => {
  const wires = [...fixture, ...parseSop(`
@entry fixture.entry owner=$s key=$key value="observed"
@release fixture.release owner=$s version="v1"
`)];
  const [, direct] = inspect(wires).producers;
  const [ready] = supportedBy(direct, 'root');
  assert.equal(ready.status, 'premises_satisfied');
  assert.deepEqual(ready.matched.map(row => row.witness), ['root', 'entry', 'release']);
  assert.deepEqual(ready.missing, []);
  assert.equal(runGraphProgram(wires, parseGraphRules(source)).wires.filter(wire => wire.type === 'fixture.observation').length, 1);
  const changed = source.replace('fixture.release owner=?subject', 'fixture.other_release owner=?subject');
  assert.equal(supportedBy(inspect(wires, changed).producers[1], 'root')[0].missing[0].type, 'fixture.other_release');
  assert.equal(wires.some(wire => wire.type === 'fixture.observation'), false);
});

test('stratified guards report their blocker, while an unknown guard binding remains deferred', () => {
  const wires = [...fixture, ...parseSop('@block fixture.block owner=$s code="z"')];
  const rule = `
@guarded graph.rule stage=1
  when="fixture.root subject=?subject"
  when="fixture.entry owner=?subject value=?code"
  unless="fixture.block owner=?subject code=?code"
  emit="fixture.observation ref.subject=?subject"
`;
  const [incomplete] = supportedBy(inspect(wires, rule).producers[0], 'root');
  assert.equal(incomplete.guards[0].status, 'deferred');
  const augmented = [...wires, ...parseSop('@entry fixture.entry owner=$s value="z"')];
  const [blocked] = supportedBy(inspect(augmented, rule, { earlier: wires }).producers[0], 'root');
  assert.equal(blocked.status, 'blocked');
  assert.equal(blocked.guards[0].witness, 'block');
  const [clear] = supportedBy(inspect(augmented, rule, { earlier: fixture }).producers[0], 'root');
  assert.equal(clear.status, 'premises_satisfied');
  assert.equal(clear.guards[0].status, 'clear');
});

test('aggregate deficits count distinct projected references, reject overflow, and keep witness IDs', () => {
  const wires = [...fixture, ...parseSop(`
@m1 fixture.member owner=$s target=$x
@m2 fixture.member owner=$s target=$x
@foreign fixture.member owner=$other target=$y
`)];
  const rule = `
@aggregate graph.rule stage=1
  when="fixture.root subject=?subject"
  collect="fixture.member owner=?subject project=target min_count=2 max_count=3 as=?members"
  emit="fixture.observation refs.member=?members"
`;
  const [short] = supportedBy(inspect(wires, rule).producers[0], 'root');
  assert.equal(short.collections[0].status, 'short');
  assert.equal(short.collections[0].deficit, 1);
  assert.deepEqual(short.collections[0].witnesses, ['m1', 'm2']);
  assert.deepEqual(short.collections[0].projected, ['x']);
  assert.deepEqual(short.output.unbound, ['members']);
  const [over] = supportedBy(inspect([...wires, ...parseSop('@extra fixture.member owner=$s target=$y target=$z target=$w')], rule)
    .producers[0], 'root');
  assert.equal(over.status, 'blocked');
  assert.equal(over.collections[0].status, 'over');
});

test('address conflicts, cyclic prerequisites, and a bounded search do not become enabled actions', () => {
  const rule = `
@cycle graph.rule
  when="fixture.root subject=?address"
  when="fixture.entry id=?address"
  when="fixture.observation owner=?address"
  emit="fixture.observation ref.owner=?address"
`;
  const [anchor] = supportedBy(inspect(fixture, rule).producers[0], 'root');
  assert.equal(anchor.status, 'blocked');
  assert.equal(anchor.missing[0].status, 'conflicting_address');
  assert.equal(anchor.missing[0].witness, 's');
  assert.equal(anchor.missing[1].status, 'potentially_circular');
  const exhausted = inspect(fixture, rule, { maxChecks: 1 });
  assert.equal(exhausted.complete, false);
  assert.equal(exhausted.status, 'budget_exhausted');
  assert.equal(exhausted.checks, 1);
  assert.equal(exhausted.producers[0].complete, false);
});

test('a fully grounded selector can be staged as a question using a separate SOP source policy', () => {
  const rule = `
@retrieve graph.rule
  when="fixture.root subject=?subject lookup=?key"
  when="fixture.entry owner=?subject key=?key category=primary"
  emit="fixture.observation ref.subject=?subject"
`;
  const [path] = supportedBy(inspect(fixture, rule).producers[0], 'root');
  const [premise] = path.missing;
  assert.equal(premise.status, 'missing');
  assert.deepEqual(premise.unbound, []);
  const circuit = new Circuit();
  const typedPremise = circuit.makeWire('bound', 'fixture.bound_premise', {
    selector_type: premise.type, owner: premise.bindings.subject, key: premise.bindings.key,
  }, { owner: 'ref', key: 'ref' });
  const policy = parseSop('@allowed fixture.source_policy selector_type=fixture.entry source=local_catalog');
  const assemble = parseGraphRules(`
@form graph.rule
  when="fixture.bound_premise selector_type=?type owner=?owner key=?key"
  when="fixture.source_policy selector_type=?type source=?source"
  emit="fixture.lookup_question ref.owner=?owner ref.key=?key source=?source"
`);
  const question = runGraphProgram([typedPremise, ...policy], assemble).firings[0].produced[0];
  const contract = new SchemaValidator();
  contract.loadSchemaText(`
@question core.type of=fixture.lookup_question closed=true
@question.owner core.slot of=fixture.lookup_question key=owner kind=ref type=fixture.subject required=true
@question.key core.slot of=fixture.lookup_question key=key kind=ref type=fixture.lookup_key required=true
@question.source core.slot of=fixture.lookup_question key=source kind=atom required=true
`);
  const referenceWires = [...fixture, ...parseSop('@key fixture.lookup_key')];
  assert.equal(contract.validate([question], { strictUnknownTypes: true, referenceWires }).ok, true);
  assert.deepEqual(question.attrs, { owner: ['$s'], key: ['$key'], source: ['local_catalog'] });
  const switched = parseSop('@allowed fixture.source_policy selector_type=fixture.entry source=another_catalog');
  assert.deepEqual(runGraphProgram([typedPremise, ...switched], assemble).firings[0].produced[0].attrs.source, ['another_catalog']);
  assert.equal(runGraphProgram([typedPremise], assemble).firings.length, 0);
});

test('an explicit existing anchor excludes alternative facts from a different goal', () => {
  const result = inspect(fixture, source, { anchor: 'root' });
  assert.ok(result.producers.every(producer => producer.alternatives.length === 1));
  assert.ok(result.producers.every(producer => producer.alternatives[0].matched[0].witness === 'root'));
  assert.throws(() => inspect(fixture, source, { anchor: 'invented' }), /existing witness/);
});

test('an open selector operator awaits its binding instead of suggesting an unbound lookup', () => {
  const rule = `
@open graph.rule
  when="fixture.root subject=?subject"
  when="fixture.release owner=?subject threshold=?threshold"
  when="fixture.signal owner=?subject less.value=?threshold"
  emit="fixture.observation ref.subject=?subject"
`;
  const wires = [...fixture, ...parseSop('@signal fixture.signal owner=$s value=1')];
  const [path] = supportedBy(inspect(wires, rule, { anchor: 'root' }).producers[0], 'root');
  assert.deepEqual(path.missing.map(premise => premise.status), ['missing', 'deferred']);
  assert.deepEqual(path.missing[1].unbound, ['threshold']);
});
