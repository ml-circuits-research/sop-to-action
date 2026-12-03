import assert from 'node:assert/strict';
import test from 'node:test';
import { loadStageCases, readStageCase, validateContinuity, writeStageCase } from '../markdown.mjs';
import { createStageRunner, matchesOutput } from '../runner.mjs';
import { parseSop } from '../../kernel/src/sop.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';

const corpus = loadStageCases();
const subject = corpus.find(fixture => fixture.id === 'realization/render-unsupported/greenhouse');

test('stage Markdown roundtrips Context, Request, empty and nested-fence SOP variants', () => {
  const fixture = {
    id: 'roundtrip', stage: 'realization', family: 'format', origin: 'synthetic',
    context: '@turn turn.input text="one ``` two"', input: '', inputOrder: ['turn'],
    variants: [
      { name: 'No output', mode: 'exact', expected: '' },
      { name: 'One reply', mode: 'pattern', expected: '@reply chat.reply text="one ``` two"' },
    ],
  };
  const markdown = writeStageCase(fixture);
  assert.deepEqual(readStageCase(markdown), fixture);
  assert.match(markdown, /^\u0060{4}sop$/mu);
  assert.doesNotMatch(markdown, /\n\n$/u);
});

test('stage runner chooses the matching variant and validates every declared result variant', () => {
  const runner = createStageRunner();
  const [original] = subject.variants;
  const alternate = { ...original, name: 'Alternate wording', expected: original.expected.replace(
    'I could not form a supported plan for this request.', 'A supported plan could not be formed.',
  ) };
  const result = runner.run({ ...subject, variants: [alternate, original] });
  assert.equal(result.variant, original.name, result.error);
  const invalid = [
    ['unknown slot', original.expected + ' no_such_slot="x"', /unknown-key/u],
    ['malformed reference', original.expected.replace('source=$turn', 'source="turn"'), /kind/u],
    ['multiple singleton values', original.expected + ' text="extra"', /cardinality/u],
    ['wrong reference target', original.expected.replace('template=$template.unsupported', 'template=$turn'), /ref target/u],
    ['undeclared generated reference', original.expected.replace('source=$turn', 'source=$request.render.reply'), /dangling/u],
    ['undeclared result type', '@bogus made.up', /Undeclared Result output type/u],
  ];
  for (const [name, expected, diagnostic] of invalid) {
    const result = runner.run({ ...subject, variants: [original, { name, mode: 'pattern', expected }] });
    assert.equal(result.passed, false, name);
    assert.match(result.error, diagnostic, name);
  }
  const impossible = { ...original, expected: original.expected.replace(' template=$template.unsupported', ''),
    absent: { expected: ['template'] } };
  assert.match(runner.run({ ...subject, variants: [original, impossible] }).error, /open-key/u);
  assert.match(runner.run({ ...subject, variants: [{ ...original, mode: 'bad' }] }).error, /Invalid Result variant mode/u);
});

test('matches all references consistently and preserves ordered values and exact versus pattern fields', () => {
  const patterns = parseSop('@p item value="x"\n@q item value="y"\n@l link item=$p item=$q');
  const actual = parseSop('@b item value="y"\n@a item value="x" context="more"\n@c link item=$a item=$b');
  const reordered = parseSop('@b item value="y"\n@a item value="x"\n@c link item=$b item=$a');
  assert.equal(matchesOutput(patterns, actual), true);
  assert.equal(matchesOutput(patterns, actual, { p: ['context'] }), false);
  assert.equal(matchesOutput(patterns, actual, {}, 'exact'), false);
  assert.equal(matchesOutput(patterns, reordered), false);
});

test('stage runner reuses the compilation when inputs and result policies differ', () => {
  let compilations = 0;
  const runner = createStageRunner({ compile(...args) {
    compilations++;
    return compileWireProgram(...args);
  } });
  assert.equal(runner.run(subject).passed, true);
  assert.match(runner.run({ ...subject, inputOrder: ['does-not-exist'] }).error, /inputOrder/u);
  assert.equal(runner.run(subject).passed, true);
  assert.equal(compilations, 1);
});

test('stage cases run a substitute through the same typed gate and Result comparison', async () => {
  const { executeWaves } = await import('../../kernel/src/wave-executor.mjs');
  let calls = 0;
  const runner = createStageRunner({
    stageStrategies: {
      realization: {
        id: 'realization.test',
        executeWaves(...args) {
          calls++;
          return executeWaves(...args);
        },
      },
    },
  });
  const result = runner.run(subject);
  assert.equal(result.strategy, 'realization.test');
  assert.equal(result.passed, true, result.error);
  assert.equal(calls, 1);
});

test('the same full Result contract accepts the two declared capital methods', () => {
  const fixture = corpus.find(candidate => candidate.family === 'strategy-equivalence');
  const reference = createStageRunner().run(fixture);
  const graphRunner = createStageRunner({
    stageStrategies: {
      planning: {
        id: 'planning.graph-method',
        program: { plan_refinement: { ruleWorlds: ['strategy-fixtures/graph-method.sop'] } },
      },
    },
  });
  const graph = graphRunner.run(fixture);
  assert.equal(reference.passed, true, reference.error);
  assert.equal(graph.passed, true, graph.error);
  assert.deepEqual(reference.admissibility.matchedExamples, ['Index lookup']);
  assert.deepEqual(graph.admissibility.matchedExamples, ['Direct graph lookup']);
  assert.deepEqual(graph.admissibility.signals.map(({ matched }) => matched), [true, false]);

  const unseen = graphRunner.run({ ...fixture, variants: fixture.variants.slice(0, 1) });
  assert.equal(unseen.passed, true, unseen.error);
  assert.deepEqual(unseen.admissibility.matchedExamples, []);
  const forbidden = graphRunner.run({
    ...fixture, forbidden: '@wrong plan.step goal=$goal operation=graph_lookup',
  });
  assert.equal(forbidden.passed, false);
  assert.equal(forbidden.admissibility.forbiddenMatched, true);
  const wrongOwner = graphRunner.run({
    ...fixture, required: '@wanted plan.step goal=$goal relation=capital label="Sweden"',
  });
  assert.equal(wrongOwner.passed, false);
  assert.equal(wrongOwner.admissibility.requiredMatched, false);
  assert.match(graphRunner.run({ ...fixture, required: '@vague plan.step' }).error, /at least one slot/u);
  assert.match(graphRunner.run({ ...fixture, signals: [
    { name: 'Wrong type', expected: '@bad chat.reply text="unsupported"' },
  ] }).error, /Undeclared Result output type/u);
});

test('every installed stage has at least 100 unique Markdown cases', () => {
  const { program } = compileWireProgram(null);
  const counts = new Map();
  for (const { stage } of corpus) counts.set(stage, (counts.get(stage) ?? 0) + 1);
  assert.deepEqual([...counts.keys()].sort(), program.map(({ stage }) => stage.name).sort());
  for (const [stage, count] of counts) assert.ok(count >= 100, stage + ' has only ' + count + ' cases');
});

test('scenario steps identify the actual preceding card across stage directories', () => {
  const first = { ...subject, id: 'first', scenario: 'shared', step: 1 };
  const second = { ...subject, id: 'second', scenario: 'shared', step: 2, predecessor: first.id };
  const cards = [second, first].map(fixture => readStageCase(writeStageCase(fixture)));
  assert.doesNotThrow(() => validateContinuity(cards));
  assert.throws(() => validateContinuity(cards.slice(0, 1)), /Invalid scenario predecessor/u);
  assert.throws(() => validateContinuity([...cards, { ...first, id: 'other' }]), /Duplicate scenario step/u);
});

test('admissibility permits extra valid outputs and still checks forbidden output and every example', () => {
  const source = corpus.find(fixture => fixture.id === 'realization/multiple-render-sources/museum');
  const [first, second] = source.variants[0].expected.split('\n');
  const fixture = { ...source, resultPolicy: 'constraints', required: first, variants: [] };
  const runner = createStageRunner();
  const admissible = runner.run(fixture);
  assert.equal(admissible.outputCount, 2);
  assert.equal(admissible.passed, true, admissible.error);
  assert.equal(admissible.admissibility.requiredWitnesses.length, 1);

  const forbidden = runner.run({ ...fixture, forbidden: second });
  assert.equal(forbidden.passed, false);
  assert.equal(forbidden.admissibility.forbiddenWitnesses.length, 1);

  const badExample = runner.run({
    ...fixture, variants: [{ name: 'Invalid example', mode: 'pattern', expected: second + ' invalid="slot"' }],
  });
  assert.match(badExample.error, /Invalid Result variant Invalid example/u);
});

test('variant metadata rejects unknown fields before comparison', () => {
  const markdown = writeStageCase(subject).replace('"mode":"pattern"',
    '"mode":"pattern","abset":{"expected":["template"]}');
  assert.throws(() => readStageCase(markdown), /Invalid Result variant metadata fields/u);

  const runner = createStageRunner();
  const [expected] = subject.variants;
  const result = runner.run({ ...subject, variants: [expected, { ...expected, abset: { expected: ['template'] } }] });
  assert.equal(result.passed, false);
  assert.match(result.error, /Invalid Result variant metadata fields/u);
});

test('preallocated output addresses are fixed while newly generated aliases may be renamed', () => {
  const fixture = corpus.find(value => value.id === 'benchmark/workshop-budget-arithmetic/tool_execution');
  const runner = createStageRunner();
  const original = runner.run(fixture);
  assert.equal(original.passed, true, original.error);
  const [expected] = fixture.variants;
  const swapped = expected.expected
    .replace('@value.a ', '@temp ').replace('@value.b ', '@value.a ').replace('@temp ', '@value.b ');
  assert.equal(runner.run({ ...fixture, variants: [{ ...expected, expected: swapped }] }).passed, false);

  const [reply] = subject.variants;
  const renamed = { ...reply, expected: reply.expected.replace('@expected ', '@renamed ') };
  assert.equal(runner.run({ ...subject, variants: [renamed] }).passed, true);
});
