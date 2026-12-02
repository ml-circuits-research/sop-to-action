import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { digest } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { evaluateEdit, evaluateNatural } from './oracle.mjs';
import { selectRegisterEdits } from './selection.mjs';
import { selectHoldout } from './holdout.mjs';
import { naturalReview } from './natural-review.mjs';

const { values } = parseArgs({ options: {
  record: { type: 'boolean' }, external: { type: 'boolean' }, transfer: { type: 'boolean' }, runtime: { type: 'string' },
  snapshot: { type: 'string' }, holdout: { type: 'boolean' },
} });
const base = fileURLToPath(new URL('../../../', import.meta.url));
const externalDirectory = resolve(base, '.cache/register-edit');
if ([values.external, values.transfer, values.holdout].filter(Boolean).length > 1) throw new Error('Select authored transfer or external input');
const authored = readFileSync(new URL(values.transfer ? 'transfer.json' : 'cases.json', import.meta.url), 'utf8');
const external = values.holdout ? selectHoldout() : values.external ? selectRegisterEdits() : null;
const inputs = external ? [...external.general, ...external.explicit] : JSON.parse(authored);
const selection = inputs.map(({ id, prompt }) => ({ id, turns: [prompt] }));
const binding = {
  pool: values.holdout ? 'wildchat-register-edit-holdout' : values.external ? 'wildchat-register-edit' : values.transfer ? 'register-edit-new-topics' : 'authored-register-edit',
  manifestDigest: external?.stats.manifestDigest ?? digest(authored), percent: 100,
  sampleSeed: external?.stats.seed ?? 'register-edit-authored-01', nlu: 'brainvss',
};
const runtime = resolve(values.runtime ?? base);
const snapshot = values.snapshot ? resolve(values.snapshot) : external ? resolve(externalDirectory, values.holdout ? 'holdout.brainvss.json' : 'brainvss.json') : fileURLToPath(new URL(values.transfer ? 'transfer.brainvss.json' : 'brainvss.json', import.meta.url));

if (values.record) {
  if (external) mkdirSync(externalDirectory, { recursive: true });
  const { createNluReader } = await import(pathToFileURL(resolve(runtime, 'src/nlu/reader.mjs')).href);
  const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), selection);
  try {
    for (const { prompt } of inputs) await reader.parse(prompt);
    reader.save(snapshot, binding);
  } finally {
    await reader.close();
  }
} else {
  const captured = loadSyntaxSnapshot(snapshot);
  const reader = replaySyntaxReader(captured, selection, binding);
  const { createSynthesizer } = await import(pathToFileURL(resolve(runtime, 'src/index.mjs')).href);
  const { sourceEnvelopeProjection } = await import(pathToFileURL(resolve(runtime, 'src/nlu/source-envelope.mjs')).href);
  const app = await createSynthesizer({
    storage: 'sqlite', sqlitePath: resolve(base, 'knowledge/data/browser.sqlite'), nluReader: reader,
  });
  const results = [];
  try {
    for (const [index, input] of inputs.entries()) {
      const identity = external ? {
        id: index + 1,
        verbBin: input.verbBin ?? 'unclassified',
        form: input.form ?? 'directive_first',
        envelope: sourceEnvelopeProjection(input.prompt).status,
        review: values.holdout ? null : naturalReview(external.stats.frozenSelectionDigest, index + 1),
        explicitExpansion: input.explicitExpansion ?? input.kinds.includes('contractions'),
      } : { id: input.id, operation: input.operation, control: input.control };
      try {
        const turn = await app.createSession().turn(input.prompt, { captureStages: true });
        results.push({ ...identity, reader: turn.meta.nluStatus,
          ...(external ? evaluateNatural(input, turn) : evaluateEdit(input, turn)) });
      } catch (error) {
        results.push({ ...identity, status: 'runtime_error', ...(external ? {} : { error: error.message }) });
      }
    }
    reader.finish();
  } finally {
    await app.close();
  }
  const summarize = (rows) => ({
    rows: rows.length,
    readerOk: rows.filter(({ reader }) => reader === 'ok').length,
    runtimeErrors: rows.filter(({ status }) => status === 'runtime_error').length,
    activation: rows.filter((row) => row.activation).length,
    meaningful: rows.filter((row) => row.meaningful).length,
    fullVerified: external ? null : rows.filter((row) => row.fullVerified).length,
    partialVerified: external ? null : rows.filter((row) => row.partialVerified).length,
    verifiedNoOp: rows.filter((row) => row.verifiedNoOp).length,
    verifiedAbstention: rows.filter((row) => row.verifiedAbstention).length,
    falseActivation: rows.filter((row) => row.falseActivation || row.unsafeNoOp || row.unsafeRewrite).length,
    statuses: Object.fromEntries([...new Set(rows.map(({ status }) => status))].sort()
      .map((status) => [status, rows.filter((row) => row.status === status).length])),
  });
  const histogram = (rows, property) => Object.fromEntries([...new Set(rows.map((row) => row[property]))].sort()
    .map((key) => [key, rows.filter((row) => row[property] === key).length]));
  const literalSummary = (rows) => {
    const totals = {};
    for (const { literalPreservation } of rows) for (const [kind, counts] of Object.entries(literalPreservation ?? {})) {
      const total = totals[kind] ??= { measuredEdits: 0, source: 0, missing: 0, extra: 0 };
      total.measuredEdits++;
      total.source += counts.source;
      total.missing += counts.missing;
      total.extra += counts.extra;
    }
    return totals;
  };
  const boundaries = (rows) => ({
    leadingVerb: histogram(rows, 'verbBin'),
    form: histogram(rows, 'form'),
    independentlyBoundPassages: rows.filter((row) => row.sourceBound).length,
    passageMismatch: rows.filter((row) => row.envelope === 'bounded' && !row.sourceBound).length,
    independentlyVerifiedEdits: rows.filter((row) => row.meaningful && row.preserved).length,
    constraintChecks: histogram(rows, 'constraints'),
    literals: literalSummary(rows),
    sourceEnvelope: histogram(rows, 'envelope'),
    firstMissing: histogram(rows.map((row) => ({
      boundary: row.status === 'runtime_error' ? 'runtime_error'
        : row.envelope !== 'bounded' ? 'source_envelope'
        : row.reader !== 'ok' ? 'reader'
        : !row.sourceBound ? 'passage_ownership'
        : !row.goalCount ? 'goal'
        : !row.toolCount ? 'tool'
        : !row.meaningful ? 'delivered_edit' : 'none',
    })), 'boundary'),
    exactGoals: rows.filter((row) => row.goalCount && row.goalRequirement === 'expand_contractions').length,
    partialGoals: rows.filter((row) => row.goalCount && ['formal_register', 'professional_register'].includes(row.goalRequirement)).length,
    toolRuns: rows.filter((row) => row.toolCount).length,
    usefulOutputs: rows.filter((row) => row.meaningful).length,
    reviewEligible: rows.filter((row) => row.review?.reviewEligible).length,
    sourcePresentInReview: rows.filter((row) => row.review?.sourcePresent).length,
    reviewedOperation: histogram(rows.filter((row) => row.review).map((row) => ({
      operation: row.review.operation,
    })), 'operation'),
  });
  const groups = external
    ? { general: results.filter((row) => !row.explicitExpansion), explicit: results.filter((row) => row.explicitExpansion) }
    : Object.fromEntries(['expand', 'register', 'concise', 'control'].map((group) => [
      group, results.filter((row) => group === 'control' ? row.control : !row.control && row.operation === group),
    ]));
  console.log(JSON.stringify({
    inputDigest: binding.manifestDigest, syntaxDigest: captured.parseDigest, selection: external?.stats,
    groups: Object.fromEntries(Object.entries(groups).map(([name, rows]) => [name, summarize(rows)])),
    ...(external ? { boundaries: Object.fromEntries(Object.entries(groups).map(([name, rows]) => [name, boundaries(rows)])) } : { results }),
  }, null, 2));
}
