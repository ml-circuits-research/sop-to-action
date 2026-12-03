import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues } from '../../kernel/src/sop.mjs';
import { projectCommandCandidates } from '../src/index.mjs';
import { createDialogueSemantics } from '../src/dialogue.mjs';

const clause = '@command syntax.clause form=imperative verb="Calibrate" complement=$sensor';
const sensor = '@sensor syntax.nominal head="sensor" dependent="the"';

function runner(t) {
  const dialogue = createDialogueSemantics({ knowledgeStore: null });
  t.after(() => dialogue.close());
  const conversation = dialogue.createConversation(t.name);
  return (text, ...lines) => new Circuit(conversation.turn({
    text, parse: { status: 'parsed', candidateCount: 1, sop: lines.join('\n') },
  }).semantics.wires);
}

function one(graph, type) {
  const wires = graph.byType(type);
  assert.equal(wires.length, 1, type);
  return wires[0];
}

const candidate = 'sem.command_candidate';
const port = 'sem.command_port';
const added = (graph, input) => graph.wires.filter(wire => !input.get(wire.id));

test('an unknown verb and two separately governed nominal ports retain exact source ownership', t => {
  const read = runner(t);
  const input = read('Calibrate the sensor with the reference block.', clause, sensor,
    '@block syntax.nominal head="block" dependent="the" dependent="reference"',
    '@with syntax.relation from=$command to=$block marker="with"');
  const graph = projectCommandCandidates(input.wires);
  const command = one(graph, candidate);
  assert.equal(attrFirst(command, 'verb'), 'Calibrate');
  assert.equal(attrFirst(command, 'folded_verb'), 'calibrate');
  assert.equal(attrFirst(command, 'text'), attrFirst(input.get('turn.input'), 'text'));
  assert.equal(attrFirst(command, 'residual'), ' the sensor with the reference block.');
  assert.deepEqual(attrValues(command, 'complement'), ['sensor']);
  assert.equal(attrFirst(graph.get(attrFirst(command, 'verb_span')), 'text'), 'Calibrate');
  const ports = graph.byType(port).sort((a, b) => Number(attrFirst(a, 'position')) - Number(attrFirst(b, 'position')));
  assert.deepEqual(ports.map(wire => ['nominal', 'role', 'candidate'].map(key => attrFirst(wire, key))), [
    ['sensor', 'direct_complement', command.id], ['block', 'prepositional_object', command.id],
  ]);
  const preposition = ports[1];
  assert.equal(attrFirst(preposition, 'relation'), 'with');
  assert.equal(attrFirst(graph.get(attrFirst(preposition, 'marker_span')), 'text'), 'with');
  assert.deepEqual(added(graph, input).map(wire => wire.type).sort(), [candidate, port, port].sort());

  const two = read('Zorb the panel the latch.',
    '@command syntax.clause form=imperative verb="Zorb" complement=$panel complement=$latch',
    '@panel syntax.nominal head="panel" dependent="the"',
    '@latch syntax.nominal head="latch" dependent="the"');
  const projected = projectCommandCandidates(two.wires);
  assert.equal(attrFirst(one(projected, candidate), 'verb'), 'Zorb');
  assert.deepEqual(attrValues(one(projected, candidate), 'complement'), ['panel', 'latch']);
  assert.equal(projected.byType(port).length, 2);
});

test('boundaries, negation, subjects, a second clause, and forged verb spans withhold a command', t => {
  const read = runner(t);
  const cases = [
    ['Please calibrate the sensor.', clause.replace('Calibrate', 'calibrate') + ' discourse="Please"', sensor],
    ['“Calibrate the sensor.”', clause, sensor],
    ['Calibrate the sensor?', clause, sensor],
    ['Calibrate the sensor; now.', clause + ' modifier="now"', sensor],
    ['Do not calibrate the sensor.', clause.replace('Calibrate', 'calibrate') + ' auxiliary="Do" negation="not"', sensor],
    ['You calibrate the sensor.', clause.replace('Calibrate', 'calibrate') + ' subject=$subject',
      '@subject syntax.nominal head="You"', sensor],
    ['Calibrate the sensor. Stop.', clause, sensor, '@stop syntax.clause form=imperative verb="Stop"'],
  ];
  for (const [text, ...lines] of cases) {
    const graph = projectCommandCandidates(read(text, ...lines).wires);
    assert.equal(graph.byType(candidate).length, 0, text);
  }
  const forged = read('Calibrate the sensor.', clause, sensor);
  const verb = forged.byType('turn.lexical_span').find(span => attrFirst(span, 'field') === 'verb');
  forged.rewriteWire(verb.id, { start: ['1'] }, { replace: false });
  assert.equal(projectCommandCandidates(forged.wires).byType(candidate).length, 0);
});

test('uncertain arguments stay in the raw tail and retain their original circuit', t => {
  const read = runner(t);
  const input = read('Calibrate the sensor with the reference block.', clause, sensor,
    '@block syntax.nominal head="block" dependent="the" dependent="reference"',
    '@maybe syntax.relation from=$command to=$block marker="with" attachment=ambiguous');
  const head = input.byType('turn.lexical_span').find(span =>
    attrFirst(span, 'source') === 'sensor' && attrFirst(span, 'field') === 'head');
  input.retractWire(head.id);
  const graph = projectCommandCandidates(input.wires);
  const command = one(graph, candidate);
  assert.deepEqual(attrValues(command, 'complement'), ['sensor']);
  assert.deepEqual(graph.byType(port), []);
  assert.equal(attrFirst(command, 'residual'), ' the sensor with the reference block.');
  assert.deepEqual(graph.wires.filter(wire => input.get(wire.id)), input.wires);
  assert.throws(() => projectCommandCandidates(graph.wires), /derived by this entry/u);
});

test('typed preference and constraint observations require a current exact, governed source span', t => {
  const read = runner(t);
  const input = read('Calibrate the sensor gently.', clause + ' modifier="gently"', sensor);
  const modifier = input.byType('turn.lexical_span').find(span => attrFirst(span, 'field') === 'modifier');
  const head = input.byType('turn.lexical_span').find(span => attrFirst(span, 'field') === 'head');
  for (const [kind, span] of [['preference', modifier], ['constraint', head]]) {
    const annotation = input.makeWire(kind, 'sem.command_annotation', {
      kind, turn: 'turn.input', clause: 'command', span: span.id,
    }, { turn: 'ref', clause: 'ref', span: 'ref' });
    input.addWire(annotation);
  }
  const graph = projectCommandCandidates(input.wires);
  assert.deepEqual(graph.byType('sem.command_attachment').map(wire => attrFirst(wire, 'annotation')).sort(),
    ['constraint', 'preference']);
  input.rewriteWire(modifier.id, { start: [String(Number(attrFirst(modifier, 'start')) + 1)] }, { replace: false });
  const forged = projectCommandCandidates(input.wires);
  assert.deepEqual(forged.byType('sem.command_attachment').map(wire => attrFirst(wire, 'annotation')), ['constraint']);
});

test('a quoted or colon-delimited tail retains only the independently anchored outer command', t => {
  const read = runner(t);
  for (const [text, first, nominal] of [
    ['Translate "good night".', 'Translate', '@literal syntax.nominal head="night" dependent="good"'],
    ['Summarize: system status.', 'Summarize', '@literal syntax.nominal head="status" dependent="system"'],
  ]) {
    const input = read(text, '@outer syntax.clause form=imperative verb="' + first + '" complement=$literal', nominal);
    const graph = projectCommandCandidates(input.wires);
    const command = one(graph, candidate);
    assert.equal(attrFirst(command, 'form'), 'opaque_tail');
    assert.equal(attrFirst(command, 'verb'), first);
    assert.equal(attrFirst(command, 'residual'), text.slice(first.length));
    assert.deepEqual(attrValues(command, 'complement'), []);
    assert.deepEqual(added(graph, input).map(wire => wire.type), [candidate]);
  }
});

test('a verified source envelope and literal marker project the outer verb once', t => {
  const text = 'Summarize: system status.';
  const start = text.indexOf('system');
  const input = runner(t)(text, '@outer syntax.clause form=imperative verb="Summarize" complement=$literal',
    '@literal syntax.nominal head="status" dependent="system"');
  input.addWire(input.makeWire('payload', 'turn.passage', {
    turn: 'turn.input', boundary: 'fixture', directive_end: 'Summarize'.length,
    start, end: text.length, text: text.slice(start),
  }, { turn: 'ref', boundary: 'string', text: 'string' }));
  const graph = projectCommandCandidates(input.wires);
  assert.equal(attrFirst(one(graph, candidate), 'form'), 'opaque_tail');
  assert.deepEqual(added(graph, input).map(wire => wire.type), [candidate]);
});
