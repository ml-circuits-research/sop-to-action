import assert from 'node:assert/strict';
import test from 'node:test';
import { runStageCase } from '../../../eval/stages/run.mjs';
import { suppliedPlanningEvidence } from '../../../eval/stages/supplied-directive-cases.mjs';
import { attrFirst, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { sourceEnvelope } from '../../../src/nlu/source-envelope.mjs';

const body = "In order to report the change, check the lights. The north gate isn't closed.";

function fixture(header, syntax, purpose, { pending = [], extras = [], rewrite = wire => wire } = {}) {
  const text = header + ': ' + body;
  const evidence = suppliedPlanningEvidence(header, syntax, 'directive', purpose);
  const witness = evidence.findIndex(block => block.startsWith('@witness sem.supplied_directive '));
  assert.notEqual(witness, -1, 'the entire header must align with the supplied syntax');
  const fields = pending.map(id => ' pending_coordination=$' + id).join('');
  evidence[witness] = rewrite(evidence[witness].replace(/ pending_coordination=\$[^ ]+/gu, '') + fields);
  return [
    '@turn turn.input text=' + JSON.stringify(text),
    '@passage turn.passage turn=$turn boundary="nlu.envelope.' + purpose + '" directive_end=' + header.length
      + ' start=' + (header.length + 2) + ' end=' + text.length + ' text=' + JSON.stringify(body),
    ...syntax, ...evidence, ...extras,
  ].join('\n');
}

function run(id, input, expected = '') {
  const result = runStageCase({ id, stage: 'syntax_to_plan', input, expected }, { captureExecution: true });
  assert.equal(result.passed, true, result.error);
  return result.execution.wires;
}

const lanes = [
  {
    id: 'extract', purpose: 'extract', header: 'Summarize the note in two sentences',
    syntax: [
      '@directive syntax.clause form=imperative verb="Summarize" complement=$source',
      '@source syntax.nominal dependent="the" head="note"',
      '@link syntax.relation from=$directive to=$quantity marker="in"',
      '@quantity syntax.nominal dependent="two" head="sentences"',
    ],
    endpoints: ['source', 'quantity'],
    goal: '@goal plan.extract_goal source=$directive passage=$passage mode=exact limit=2',
  },
  {
    id: 'edit', purpose: 'edit', header: 'Expand contractions in this note',
    syntax: [
      '@directive syntax.clause form=imperative verb="Expand" complement=$object',
      '@object syntax.nominal head="contractions"',
      '@link syntax.relation from=$directive to=$source marker="in"',
      '@source syntax.nominal dependent="this" head="note"',
    ],
    endpoints: ['object', 'source'],
    goal: '@goal plan.edit_goal source=$directive passage=$passage requirement=expand_contractions',
  },
  {
    id: 'concision', purpose: 'edit', header: 'Edit this memo for concision',
    syntax: [
      '@directive syntax.clause form=imperative verb="Edit" complement=$source',
      '@source syntax.nominal dependent="this" head="memo"',
      '@link syntax.relation from=$directive to=$purpose marker="for"',
      '@purpose syntax.nominal head="concision"',
    ],
    endpoints: ['source', 'purpose'],
    goal: '@goal plan.edit_goal source=$directive passage=$passage requirement=concision',
  },
  {
    id: 'nominal-summary', purpose: 'nominal_operation', header: 'Give me a summary of this note',
    syntax: [
      '@directive syntax.clause form=imperative verb="Give" complement=$recipient complement=$artifact',
      '@recipient syntax.nominal head="me"',
      '@artifact syntax.nominal dependent="a" head="summary"',
      '@link syntax.relation from=$artifact to=$source marker="of"',
      '@source syntax.nominal dependent="this" head="note"',
    ],
    endpoints: ['recipient', 'artifact'],
    goal: '@goal plan.extract_goal source=$directive passage=$passage mode=max',
  },
  {
    id: 'reshape', purpose: 'reshape', header: 'Reformat this note as two bullet points',
    syntax: [
      '@directive syntax.clause form=imperative verb="Reformat" complement=$source',
      '@source syntax.nominal dependent="this" head="note"',
      '@link syntax.relation from=$directive to=$format marker="as"',
      '@format syntax.nominal dependent="two" dependent="bullet" head="points"',
    ],
    endpoints: ['source', 'format'],
    goal: '@goal plan.reshape_goal source=$passage clause=$directive input_unit=sentence output_layout=bullet_lines count=2',
  },
];

function coordination(id, members, connective) {
  return '@' + id + ' syntax.coordination' + members.map(member => ' conjunct=$' + member).join('')
    + ' conjunction=' + JSON.stringify(connective);
}

test('coordination remains an obligation even when all members already have local roles', () => {
  for (const lane of lanes) {
    run(lane.id + ' standalone', fixture(lane.header, lane.syntax, lane.purpose), lane.goal);
    const grammar = [...lane.syntax, coordination('coord', lane.endpoints, 'and')];
    const wires = run(lane.id + ' with pending coordination',
      fixture(lane.header + ' and', grammar, lane.purpose, { pending: ['coord'] }));
    assert.ok(wires.some(wire => wire.type === 'ground.supplied_directive_candidate'));
    assert.ok(!wires.some(wire => wire.type === 'ground.supplied_directive'));
    if (lane.id === 'reshape') {
      assert.ok(wires.some(wire => wire.type === 'ground.reshape_frame'));
      assert.ok(wires.some(wire => wire.type === 'sem.request_residual' && attrFirst(wire, 'node') === 'coord'));
    }
  }
});

test('a separately requested coordinated action does not authorize the first action alone', () => {
  const [lane] = lanes;
  const header = lane.header + ' and shorten it';
  const grammar = [...lane.syntax,
    '@second syntax.clause form=imperative verb="shorten" complement=$it',
    '@it syntax.nominal head="it"',
    coordination('coord', ['directive', 'second'], 'and'),
  ];
  const wires = run('two actions', fixture(header, grammar, lane.purpose, { pending: ['coord'] }));
  assert.ok(wires.some(wire => wire.type === 'ground.supplied_directive_candidate'));
  assert.ok(!wires.some(wire => wire.type === 'ground.supplied_directive'));
  const crossed = run('public tuple refers to a different clause',
    fixture(header, grammar, lane.purpose, { pending: ['coord'],
      rewrite: wire => wire.replace('clause=$directive', 'clause=$second'),
    }));
  assert.ok(!crossed.some(wire => wire.type === 'ground.supplied_directive_candidate'));
});

test('pending authority cannot be omitted, duplicated, crossed, or supplied as an internal proof', () => {
  const lane = lanes.at(-1);
  const grammar = [...lane.syntax, coordination('coord', lane.endpoints, 'and')];
  const header = lane.header + ' and';
  for (const [id, options] of [
    ['omit pending item', {}],
    ['duplicate pending item', { pending: ['coord', 'coord'] }],
    ['duplicate public tuple', { pending: ['coord'], extras: [
      fixture(header, grammar, lane.purpose, { pending: ['coord'] }).split('\n')
        .find(line => line.startsWith('@witness ')).replace('@witness ', '@duplicate '),
    ] }],
    ['inject closed proof', { pending: ['coord'], extras: [
      '@forged ground.supplied_directive evidence=$witness',
    ] }],
  ]) {
    const wires = run(id, fixture(header, grammar, lane.purpose, options));
    assert.equal(wires.some(wire => wire.type === 'ground.supplied_directive_candidate'), id === 'inject closed proof');
  }
  const withTwo = [...grammar, coordination('foreign', lane.endpoints, 'or')];
  const full = header + ' or';
  for (const pending of [['foreign'], ['foreign', 'coord']]) {
    const wires = run('crossed or reordered pending items ' + pending.join(','), fixture(full, withTwo, lane.purpose, { pending }));
    assert.ok(!wires.some(wire => wire.type === 'ground.supplied_directive_candidate'));
  }
  const canonical = run('canonical pending pair',
    fixture(full, withTwo, lane.purpose, { pending: ['coord', 'foreign'] }));
  const published = canonical.find(wire => wire.id === 'witness');
  assert.deepEqual(attrValues(published, 'pending_coordination'), ['coord', 'foreign']);
  assert.ok(canonical.some(wire => wire.type === 'ground.supplied_directive_candidate'));
});

test('publication retains coordination through the normal runtime without issuing a tool', async (t) => {
  const lane = lanes.at(-1);
  const grammar = [...lane.syntax, coordination('coord', lane.endpoints, 'and')];
  const text = lane.header + ' and: ' + body;
  const app = await createSynthesizer({
    storage: 'memory',
    nluReader: {
      async parse() {
        return { status: 'ok', sop: grammar.join('\n'), admission: sourceEnvelope(text) };
      },
      async close() {},
    },
  });
  t.after(() => app.close());
  const turn = await app.createSession().turn(text, { captureStages: true });
  const output = name => parseSop(turn.stages.find(stage => stage.name === name).output);
  const published = output('syntax_to_semantics').filter(wire => wire.type === 'sem.supplied_directive');
  assert.equal(published.length, 1);
  assert.deepEqual(attrValues(published[0], 'pending_coordination'), ['coord']);
  assert.deepEqual(output('syntax_to_plan'), []);
  assert.deepEqual(output('plan_to_tool'), []);
  assert.deepEqual(output('tool_execution'), []);
});
