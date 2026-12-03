import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStageStrategies } from '../stages.mjs';

const libraryRoot = new URL('../', import.meta.url);
const ownership = createStageStrategies();

import { formatSop, parseSop } from '../kernel/src/sop.mjs';
const fields = new Set(['id', 'stage', 'family', 'origin', 'status', 'storage', 'withoutDefaults', 'inputOrder', 'variants',
  'resultPolicy', 'expectation', 'signals', 'scenario', 'step', 'predecessor']);
const variantFields = new Set(['name', 'mode', 'absent', 'internal', 'review']);

export function validateVariantFields(variant, { inline = false } = {}) {
  if (!variant || typeof variant !== 'object' || Array.isArray(variant)
      || Object.keys(variant).some(key => !variantFields.has(key) && !(inline && key === 'expected'))) {
    throw new Error('Invalid Result variant metadata fields');
  }
  if (typeof variant.name !== 'string' || !variant.name.trim()) {
    throw new Error('Invalid Result variant metadata');
  }
  if (variant.absent !== undefined && (!variant.absent || Array.isArray(variant.absent) || typeof variant.absent !== 'object'
    || Object.values(variant.absent).some(keys => !Array.isArray(keys) || keys.some(key => typeof key !== 'string')))) {
    throw new Error('Invalid Result absence constraints');
  }
  if (variant.internal !== undefined && (!variant.internal || Array.isArray(variant.internal)
    || typeof variant.internal !== 'object' || Object.values(variant.internal).some(type => typeof type !== 'string'))) {
    throw new Error('Invalid Result internal reference declarations');
  }
  if (variant.review !== undefined) validateExampleReview(variant.review);
}

const reviewFields = ['decision', 'reviewer', 'reviewerKind', 'reviewedAt', 'fixtureDigest', 'catalogDigest', 'candidateDigest'];

export function validateExampleReview(review) {
  if (!review || typeof review !== 'object' || Array.isArray(review)
      || Object.keys(review).length !== reviewFields.length || reviewFields.some(key => !Object.hasOwn(review, key))
      || review.decision !== 'approved' || !['human', 'model'].includes(review.reviewerKind)
      || typeof review.reviewer !== 'string' || !review.reviewer.trim()
      || typeof review.reviewedAt !== 'string' || !Number.isFinite(Date.parse(review.reviewedAt))
      || new Date(review.reviewedAt).toISOString() !== review.reviewedAt
      || ['fixtureDigest', 'catalogDigest', 'candidateDigest'].some(key => typeof review[key] !== 'string' || !/^[a-f0-9]{64}$/u.test(review[key]))) {
    throw new Error('Invalid approved example review provenance');
  }
}

export function validateReviewedExample(variant) {
  if (!variant.review || variant.mode !== 'exact') throw new Error('Exploration examples require exact approved review provenance');
  const sop = formatSop(parseSop(variant.expected));
  if (!sop || createHash('sha256').update(sop).digest('hex') !== variant.review.candidateDigest) {
    throw new Error('Exploration example circuit does not match approved candidate digest');
  }
}

const empty = '# empty';

function block(sop) {
  const text = sop?.trim() || empty;
  const longest = Math.max(2, ...[...text.matchAll(/`+/gu)].map(({ 0: marks }) => marks.length));
  const fence = '`'.repeat(longest + 1);
  return [fence + 'sop', text, fence].join('\n');
}

export function writeStageCase(fixture) {
  const exploration = fixture.resultPolicy === 'exploration';
  const constrained = fixture.resultPolicy === 'constraints';
  const variants = fixture.variants ?? (constrained || exploration ? [] : [{
    name: 'Expected output', mode: 'pattern', expected: fixture.expected, absent: fixture.absent,
  }]);
  const { id, stage, family = id, origin = 'authored-stage-fixture', status, storage, withoutDefaults, inputOrder,
    resultPolicy, expectation, scenario, step, predecessor } = fixture;
  const metadata = {
    id, stage, family, origin, status, storage, withoutDefaults, inputOrder, resultPolicy, expectation, scenario, step, predecessor,
    signals: fixture.signals?.map(({ name }) => name),
    variants: exploration && !variants.length ? undefined : variants.map(({ name = 'Expected output', mode = 'exact', absent, internal, review }) => ({ name, mode, absent, internal, review })),
  };
  const context = [fixture.context, fixture.records, fixture.graph].filter(Boolean).join('\n');
  const header = Object.entries(metadata).filter(([, value]) => value !== undefined)
    .map(([key, value]) => key + ': ' + JSON.stringify(value));
  const checks = [];
  const section = (heading, sop) => ['### ' + heading, '', block(sop), ''];
  if (constrained || exploration) {
    if (constrained || fixture.required !== undefined) checks.push(...section('Required', fixture.required));
    if (fixture.forbidden !== undefined) checks.push(...section('Forbidden', fixture.forbidden));
    fixture.signals?.forEach(({ expected }, index) => checks.push(...section('Signal ' + (index + 1), expected)));
  }
  const examples = variants.flatMap(({ expected }, index) => section('Variant ' + (index + 1), expected));
  const sections = exploration ? [
    ...(checks.length ? ['## Checks', '', ...checks] : []),
    ...(examples.length ? ['## Result', '', ...examples] : []),
  ] : ['## Result', '', ...checks, ...examples];
  return ['---', ...header, '---', '', '## Context', '', block(context), '', '## Request', '',
    block(fixture.input), '', ...sections].join('\n').trimEnd() + '\n';
}

function readBlock(lines, cursor) {
  while (lines[cursor] === '') cursor++;
  const delimiter = /^(`{3,})sop$/u.exec(lines[cursor++] ?? '')?.[1];
  if (!delimiter) throw new Error('Expected a fenced SOP block');
  const end = lines.indexOf(delimiter, cursor);
  if (end < 0) throw new Error('Unterminated SOP block');
  const sop = lines.slice(cursor, end).join('\n').trim();
  if (!sop) throw new Error('Use # empty for an empty SOP block');
  return { sop: sop === empty ? '' : sop, cursor: end + 1 };
}

export function readStageCase(text) {
  const lines = text.replaceAll('\r\n', '\n').split('\n');
  if (lines[0] !== '---') throw new Error('Expected stage case frontmatter');
  const metadata = {};
  let cursor = 1;
  while (cursor < lines.length && lines[cursor] !== '---') {
    const match = /^(\w+): (.+)$/u.exec(lines[cursor++]);
    if (!match || !fields.has(match[1]) || Object.hasOwn(metadata, match[1])) {
      throw new Error('Invalid or duplicate stage case metadata field');
    }
    metadata[match[1]] = JSON.parse(match[2]);
  }
  if (lines[cursor++] !== '---') throw new Error('Unterminated stage case frontmatter');
  for (const key of ['id', 'stage', 'family', 'origin']) {
    if (typeof metadata[key] !== 'string' || !metadata[key].trim()) throw new Error('Missing metadata field ' + key);
  }
  if (!/^[a-z][a-z_]+$/u.test(metadata.stage)) throw new Error('Invalid stage name');
  if (metadata.withoutDefaults !== undefined && (!Array.isArray(metadata.withoutDefaults)
    || metadata.withoutDefaults.some(id => typeof id !== 'string'))) throw new Error('Invalid withoutDefaults');
  if (metadata.inputOrder !== undefined && (!Array.isArray(metadata.inputOrder)
    || metadata.inputOrder.some(id => typeof id !== 'string' || !id)
    || new Set(metadata.inputOrder).size !== metadata.inputOrder.length)) throw new Error('Invalid inputOrder');
  if (metadata.status !== undefined && typeof metadata.status !== 'string') throw new Error('Invalid status');
  if (metadata.storage !== undefined && !['memory', 'unavailable'].includes(metadata.storage)) {
    throw new Error('Invalid storage mode');
  }
  const { scenario, step, predecessor, resultPolicy = 'alternatives' } = metadata;
  if (scenario !== undefined || step !== undefined || predecessor !== undefined) {
    if (typeof scenario !== 'string' || !scenario.trim() || !Number.isSafeInteger(step) || step < 1
      || (step === 1 ? predecessor !== undefined : typeof predecessor !== 'string' || !predecessor.trim())) {
      throw new Error('Invalid scenario continuity metadata');
    }
  }
  if (!['alternatives', 'constraints', 'exploration'].includes(resultPolicy)) throw new Error('Invalid Result policy');
  function expect(heading) {
    while (lines[cursor] === '') cursor++;
    if (lines[cursor++] !== heading) throw new Error('Expected ' + heading);
  }
  expect('## Context');
  const context = readBlock(lines, cursor);
  cursor = context.cursor;
  expect('## Request');
  const request = readBlock(lines, cursor);
  cursor = request.cursor;
  const exploration = resultPolicy === 'exploration';
  if (metadata.expectation !== undefined && (!exploration || !['positive', 'negative', 'unspecified'].includes(metadata.expectation))) {
    throw new Error('Invalid exploration expectation');
  }
  const nextHeading = () => lines.slice(cursor).find(line => line !== '');
  if (!exploration) expect('## Result');
  const outcome = {};
  const hasChecks = exploration && nextHeading() === '## Checks';
  if (hasChecks) expect('## Checks');
  if (resultPolicy === 'constraints' || hasChecks) {
    function readResult(heading) {
      expect(heading);
      const result = readBlock(lines, cursor);
      cursor = result.cursor;
      if (!result.sop) throw new Error(heading + ' must declare a nonempty SOP pattern');
      return result.sop;
    }
    if (resultPolicy === 'constraints' || nextHeading() === '### Required') outcome.required = readResult('### Required');
    if (nextHeading() === '### Forbidden') outcome.forbidden = readResult('### Forbidden');
    if (metadata.signals !== undefined) {
      if (!Array.isArray(metadata.signals) || metadata.signals.some(name => typeof name !== 'string' || !name.trim())
        || new Set(metadata.signals).size !== metadata.signals.length) throw new Error('Invalid Result signal names');
      outcome.signals = metadata.signals.map((name, index) => ({
        name, expected: readResult('### Signal ' + (index + 1)),
      }));
    }
  } else if (metadata.signals !== undefined) throw new Error('Result signals require declared Checks');
  const declared = metadata.variants ?? (exploration ? [] : undefined);
  if (exploration && declared?.length) expect('## Result');
  if (!Array.isArray(declared) || (resultPolicy === 'alternatives' && !declared.length)) {
    throw new Error('Expected at least one Result variant for alternatives policy');
  }
  const variants = declared.map((variant, index) => {
    validateVariantFields(variant);
    if (!['exact', 'pattern'].includes(variant.mode)) throw new Error('Invalid Result variant mode ' + variant.mode);
    expect('### Variant ' + (index + 1));
    const result = readBlock(lines, cursor);
    cursor = result.cursor;
    const example = { ...variant, expected: result.sop };
    if (exploration) validateReviewedExample(example);
    return example;
  });
  if (lines.slice(cursor).some(line => line.trim())) throw new Error('Unrecognized content after Result');
  return { ...metadata, ...outcome, context: context.sop, input: request.sop, variants };
}

export function stageCaseFilename(id) {
  return encodeURIComponent(id) + '.md';
}

export function stageCaseDirectory(stage) {
  return new URL(ownership.owner(stage) + '/cases/' + stage + '/', libraryRoot);
}

function directories(path) {
  return readdirSync(path, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(({ name }) => name);
}

export function loadStageCases(root = libraryRoot) {
  const fixtures = [];
  const base = root instanceof URL ? fileURLToPath(root) : root;
  const byStage = new Map();
  for (const owner of directories(base)) {
    const caseRoot = join(base, owner, 'cases');
    if (!existsSync(caseRoot)) continue;
    for (const stage of directories(caseRoot)) {
      if (ownership.owner(stage) !== owner) throw new Error('Wrong library for stage cases: ' + owner + '/cases/' + stage);
      byStage.set(stage, { owner, directory: join(caseRoot, stage) });
    }
  }
  const ids = new Set();
  for (const stage of [...byStage.keys()].sort()) {
    const { owner, directory } = byStage.get(stage);
    for (const file of readdirSync(directory).filter(entry => entry.endsWith('.md')).sort()) {
      try {
        const fixture = readStageCase(readFileSync(join(directory, file), 'utf8'));
        if (fixture.stage !== stage || ids.has(fixture.id)) throw new Error('Stage directory mismatch or duplicate case ID');
        ids.add(fixture.id);
        fixtures.push(fixture);
      } catch (error) {
        throw new Error(owner + '/cases/' + stage + '/' + file + ': ' + error.message, { cause: error });
      }
    }
  }
  validateContinuity(fixtures);
  return fixtures;
}

export function validateContinuity(fixtures) {
  const byId = new Map(fixtures.map(fixture => [fixture.id, fixture]));
  const positions = new Map();
  for (const { id, scenario, step, predecessor } of fixtures) {
    if (!scenario) continue;
    if (!positions.has(scenario)) positions.set(scenario, new Set());
    const steps = positions.get(scenario);
    if (steps.has(step)) throw new Error('Duplicate scenario step for ' + id);
    steps.add(step);
    if (step === 1) continue;
    const previous = byId.get(predecessor);
    if (previous?.scenario !== scenario || previous.step !== step - 1) {
      throw new Error('Invalid scenario predecessor for ' + id);
    }
  }
}
