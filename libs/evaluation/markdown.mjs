import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const fields = new Set(['id', 'stage', 'family', 'origin', 'status', 'storage', 'withoutDefaults', 'inputOrder', 'variants',
  'resultPolicy', 'signals', 'scenario', 'step', 'predecessor']);
const variantFields = new Set(['name', 'mode', 'absent', 'internal']);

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
}

const empty = '# empty';

function block(sop) {
  const text = sop?.trim() || empty;
  const longest = Math.max(2, ...[...text.matchAll(/`+/gu)].map(({ 0: marks }) => marks.length));
  const fence = '`'.repeat(longest + 1);
  return [fence + 'sop', text, fence].join('\n');
}

export function writeStageCase(fixture) {
  const constrained = fixture.resultPolicy === 'constraints';
  const variants = fixture.variants ?? (constrained ? [] : [{
    name: 'Expected output', mode: 'pattern', expected: fixture.expected, absent: fixture.absent,
  }]);
  const { id, stage, family = id, origin = 'authored-stage-fixture', status, storage, withoutDefaults, inputOrder,
    resultPolicy, scenario, step, predecessor } = fixture;
  const metadata = {
    id, stage, family, origin, status, storage, withoutDefaults, inputOrder, resultPolicy, scenario, step, predecessor,
    signals: fixture.signals?.map(({ name }) => name),
    variants: variants.map(({ name = 'Expected output', mode = 'exact', absent, internal }) => ({ name, mode, absent, internal })),
  };
  const context = [fixture.context, fixture.records, fixture.graph].filter(Boolean).join('\n');
  const header = Object.entries(metadata).filter(([, value]) => value !== undefined)
    .map(([key, value]) => key + ': ' + JSON.stringify(value));
  const results = [];
  const append = (heading, expected) => results.push('### ' + heading, '', block(expected), '');
  if (constrained) {
    append('Required', fixture.required);
    if (fixture.forbidden !== undefined) append('Forbidden', fixture.forbidden);
    fixture.signals?.forEach(({ expected }, index) => append('Signal ' + (index + 1), expected));
  }
  variants.forEach(({ expected }, index) => append('Variant ' + (index + 1), expected));
  return ['---', ...header, '---', '', '## Context', '', block(context), '', '## Request', '',
    block(fixture.input), '', '## Result', '', ...results].join('\n').trimEnd() + '\n';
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
  if (!['alternatives', 'constraints'].includes(resultPolicy)) throw new Error('Invalid Result policy');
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
  expect('## Result');
  const outcome = {};
  if (resultPolicy === 'constraints') {
    function readResult(heading) {
      expect(heading);
      const result = readBlock(lines, cursor);
      cursor = result.cursor;
      if (!result.sop) throw new Error(heading + ' must declare a nonempty SOP pattern');
      return result.sop;
    }
    outcome.required = readResult('### Required');
    const next = lines.slice(cursor).find(line => line !== '');
    if (next === '### Forbidden') outcome.forbidden = readResult(next);
    if (metadata.signals !== undefined) {
      if (!Array.isArray(metadata.signals) || metadata.signals.some(name => typeof name !== 'string' || !name.trim())
        || new Set(metadata.signals).size !== metadata.signals.length) throw new Error('Invalid Result signal names');
      outcome.signals = metadata.signals.map((name, index) => ({
        name, expected: readResult('### Signal ' + (index + 1)),
      }));
    }
  } else if (metadata.signals !== undefined) throw new Error('Result signals require constraints policy');
  if (!Array.isArray(metadata.variants) || (resultPolicy === 'alternatives' && !metadata.variants.length)) {
    throw new Error('Expected at least one Result variant for alternatives policy');
  }
  const variants = metadata.variants.map((variant, index) => {
    validateVariantFields(variant);
    if (!['exact', 'pattern'].includes(variant.mode)) throw new Error('Invalid Result variant mode ' + variant.mode);
    expect('### Variant ' + (index + 1));
    const result = readBlock(lines, cursor);
    cursor = result.cursor;
    return { ...variant, expected: result.sop };
  });
  if (lines.slice(cursor).some(line => line.trim())) throw new Error('Unrecognized content after Result');
  return { ...metadata, ...outcome, context: context.sop, input: request.sop, variants };
}

export function stageCaseFilename(id) {
  return encodeURIComponent(id) + '.md';
}

export function loadStageCases(root = new URL('./cases/', import.meta.url)) {
  const fixtures = [];
  const dirs = readdirSync(root, { withFileTypes: true }).filter(dir => dir.isDirectory()).map(dir => dir.name).sort();
  const base = root instanceof URL ? fileURLToPath(root) : root;
  const ids = new Set();
  for (const stage of dirs) {
    const dir = join(base, stage);
    for (const file of readdirSync(dir).filter(entry => entry.endsWith('.md')).sort()) {
      try {
        const fixture = readStageCase(readFileSync(join(dir, file), 'utf8'));
        if (fixture.stage !== stage || ids.has(fixture.id)) throw new Error('Stage directory mismatch or duplicate case ID');
        ids.add(fixture.id);
        fixtures.push(fixture);
      } catch (error) {
        throw new Error(stage + '/' + file + ': ' + error.message, { cause: error });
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
