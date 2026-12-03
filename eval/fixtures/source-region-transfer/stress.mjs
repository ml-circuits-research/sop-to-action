import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { availableParallelism, cpus, release, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const baselineCommit = '04df649b6826cb7dc3fa03847c988c9e984dbedf';
const baselineMatcherSha256 = '1f8d7df63bbe10f0de7adb593d272ed652b150ff3e919322ed5ffec773c2f5a7';
const matcherPath = 'src/core/graph-rules.mjs';
const sharedDependencies = ['src/core/sop.mjs', 'src/core/wave-executor.mjs'];
const digest = value => createHash('sha256').update(value).digest('hex');
const importFrom = (root, file) => import(pathToFileURL(resolve(root, file)).href);
const usage = 'Usage: node stress.mjs RUNTIME_ROOT [--baseline-root ARCHIVE_ROOT] [--quick | --large | --stress-only]';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    'baseline-root': { type: 'string' },
    quick: { type: 'boolean' },
    large: { type: 'boolean' },
    'stress-only': { type: 'boolean' },
    help: { type: 'boolean' },
  },
});
if (values.help) {
  console.log(usage);
  console.log('Without --baseline-root, extract the old matcher and its dependencies from git commit ' + baselineCommit + '.');
  console.log('--quick is the default. --large adds the 500-head comparison. --stress-only runs the current 3,999-unit case.');
  process.exit(0);
}
if (positionals.length !== 1 || [values.quick, values.large, values['stress-only']].filter(Boolean).length > 1) {
  throw new Error(usage);
}

const runtimeRoot = resolve(positionals[0]);
const { compileWireProgram, createWireSession } = await importFrom(runtimeRoot, 'src/runtime/program.mjs');
const compiled = compileWireProgram(null);
const graphSources = new Map(compiled.program.filter(({ stage }) => stage.interfaceName === 'graph_rewrite')
  .map(({ stage }) => [stage.name, stage.ruleWorlds
    .map(world => readFileSync(resolve(runtimeRoot, 'knowledge/stages', world), 'utf8')).join('\n')]));

function timedPrimitive(primitive, timings, kind) {
  return {
    ...primitive,
    execute(...operands) {
      const start = performance.now();
      const result = primitive.execute(...operands);
      timings[kind + 'Ms'] += performance.now() - start;
      if (kind === 'graph') timings.graphFirings += result.evidence.length;
      else timings.sourceScans++;
      return result;
    },
  };
}

function configure(matcher) {
  const timings = {};
  const program = compiled.program.map(part => {
    const { stage } = part;
    const source = graphSources.get(stage.name);
    const registry = new Map(part.registry);
    const clock = { graphMs: 0, graphFirings: 0, sourceScanMs: 0, sourceScans: 0 };
    timings[stage.name] = clock;
    if (source !== undefined) {
      const primitive = matcher.graphRulePrimitive(matcher.parseGraphRules(source), { maxFirings: part.limits.maxFirings });
      registry.set(stage.entry, timedPrimitive(primitive, clock, 'graph'));
    }
    const scan = registry.get('tool.scan_source');
    if (scan) registry.set('tool.scan_source', timedPrimitive(scan, clock, 'sourceScan'));
    return { ...part, registry };
  });
  return { program, validator: compiled.validator, timings };
}

function quotedHeads(name, heads, wordAt) {
  const words = Array.from({ length: heads }, (_, index) => wordAt(index));
  const payload = words.join(' ');
  return {
    name, heads, payloadUnits: payload.length, text: 'Repeat “' + payload + '”.', expectedReply: payload,
    syntax: [
      '@a syntax.clause form=imperative verb="Repeat" complement=$p0',
      ...words.map((word, index) => '@p' + index + ' syntax.nominal head=' + JSON.stringify(word)),
    ].join('\n'),
  };
}

const shortHeads = heads => quotedHeads('source ' + heads, heads, index => 'w' + index);
const longCase = quotedHeads('3,999-unit payload', 500, index => 'word' + String(index).padStart(3, '0'));
assert.equal(longCase.payloadUnits, 3999);
const mixed = [
  {
    name: 'arithmetic', text: 'Subtract 17 from 52.',
    syntax: [
      '@a syntax.clause form=imperative verb="Subtract" complement=$x',
      '@x syntax.nominal head="17"',
      '@e syntax.relation from=$a to=$y marker="from"',
      '@y syntax.nominal head="52"',
    ].join('\n'),
  },
  {
    name: 'two sources', text: 'Count “x” in “x x”.',
    syntax: [
      '@a syntax.clause form=imperative verb="Count" complement=$x',
      '@x syntax.nominal head="x"',
      '@e syntax.relation from=$a to=$y marker="in"',
      '@y syntax.nominal head="x x"',
    ].join('\n'),
  },
  { name: 'no reader', text: 'Reverse “Reply, café!”', syntax: '' },
  {
    name: 'extra operation', text: 'Repeat “red”. Then Wait.',
    syntax: [
      '@a syntax.clause form=imperative verb="Repeat" complement=$n',
      '@n syntax.nominal head="red"',
      '@b syntax.clause form=imperative verb="Wait" modifier="Then"',
    ].join('\n'),
  },
  {
    name: 'formatting', text: 'What is 13 plus 29? Reply with the result only.',
    syntax: [
      '@a syntax.clause form=interrogative verb="is" subject=$w complement=$x',
      '@w syntax.nominal head="What"',
      '@x syntax.nominal head="13 plus 29"',
      '@b syntax.clause form=imperative verb="Reply" modifier="only"',
      '@e syntax.relation from=$b to=$r marker="with"',
      '@r syntax.nominal head="result" dependent="the"',
    ].join('\n'),
  },
  shortHeads(8), shortHeads(32),
];

async function execute(matcher, fixture) {
  const { timings, ...runtime } = configure(matcher);
  const session = createWireSession({ ...runtime, reader: { name: 'matcher-differential' } });
  const start = performance.now();
  const result = await session.turn(fixture.text, {
    syntaxSopOverride: fixture.syntax, captureStages: true, captureOutputTypes: true,
  });
  const wallMs = performance.now() - start;
  if (fixture.expectedReply !== undefined) {
    assert.equal(result.meta.status, 'found', fixture.name + ' status');
    assert.equal(result.reply, fixture.expectedReply, fixture.name + ' reply');
  }
  return { result, wallMs, timings };
}

function fixtureDetails({ name, heads, payloadUnits, text, syntax }, result) {
  return {
    name, heads, payloadUnits, inputUnits: text.length, status: result.meta.status,
    inputSha256: digest(JSON.stringify([text, syntax])),
    replySha256: digest(JSON.stringify(result.reply)),
    circuitSha256: digest(JSON.stringify(result.circuit.wires)),
    stagesSha256: digest(JSON.stringify(result.stages)),
  };
}

async function compare(fixture, baseline, current) {
  const { result: old, ...baselineTiming } = await execute(baseline, fixture);
  const { result, ...currentTiming } = await execute(current, fixture);
  assert.deepStrictEqual(result.meta, old.meta, fixture.name + ' metadata');
  assert.deepStrictEqual(result.reply, old.reply, fixture.name + ' reply');
  assert.deepStrictEqual(result.circuit.wires, old.circuit.wires, fixture.name + ' full circuit');
  assert.deepStrictEqual(result.stages, old.stages, fixture.name + ' complete stage trace');
  return {
    ...fixtureDetails(fixture, result), exactCircuitAndTrace: true,
    baseline: baselineTiming, current: currentTiming,
  };
}

const current = await importFrom(runtimeRoot, matcherPath);
const matcherSha256 = { current: digest(readFileSync(resolve(runtimeRoot, matcherPath))) };
const policy = compiled.program.find(({ stage }) => stage.name === 'source_analysis').defaults
  .find(({ type }) => type === 'source.delimiter_policy');
const report = {
  environment: {
    node: process.version, platform: process.platform, arch: process.arch, kernel: release(),
    cpuModels: [...new Set(cpus().map(({ model }) => model))], availableParallelism: availableParallelism(),
  },
  baselineCommit, matcherSha256,
  sharedDependencySha256: Object.fromEntries(sharedDependencies.map(path =>
    [path, digest(readFileSync(resolve(runtimeRoot, path)))])),
  stageRuleSha256: digest([...graphSources.values()].join('\u0000')),
  stagePrograms: Object.fromEntries(compiled.program.map(({ stage, fingerprint, limits }) =>
    [stage.name, { fingerprint, ...limits }])),
  sourcePolicy: { id: policy.id, maxDepth: Number(policy.attrs.max_depth[0]) },
  timingScope: 'Sequential reader-free turns with full circuit and stage capture. Runtime setup and comparison are outside turn timing.',
};

let temporaryRoot;
try {
  if (!values['stress-only']) {
    let baselineRoot = values['baseline-root'];
    if (!baselineRoot) {
      temporaryRoot = mkdtempSync(join(tmpdir(), 'sop-source-matcher-'));
      const archive = execFileSync('git', ['-C', runtimeRoot, 'archive', baselineCommit, matcherPath, ...sharedDependencies]);
      execFileSync('tar', ['-x', '-C', temporaryRoot], { input: archive });
      baselineRoot = temporaryRoot;
    }
    matcherSha256.baseline = digest(readFileSync(resolve(baselineRoot, matcherPath)));
    assert.equal(matcherSha256.baseline, baselineMatcherSha256, 'baseline matcher from ' + baselineCommit);
    for (const [path, checksum] of Object.entries(report.sharedDependencySha256)) {
      assert.equal(digest(readFileSync(resolve(baselineRoot, path))), checksum, 'unchanged dependency ' + path);
    }
    const baseline = await importFrom(baselineRoot, matcherPath);
    report.differential = [];
    const fixtures = values.large ? [...mixed, shortHeads(500)] : mixed;
    for (const fixture of fixtures) report.differential.push(await compare(fixture, baseline, current));
  }
  if (values.large || values['stress-only']) {
    const { result, ...timing } = await execute(current, longCase);
    report.stress = { ...fixtureDetails(longCase, result), exactReply: true, ...timing };
  }
  console.log(JSON.stringify(report, null, 2));
} finally {
  if (temporaryRoot) rmSync(temporaryRoot, { recursive: true, force: true });
}
