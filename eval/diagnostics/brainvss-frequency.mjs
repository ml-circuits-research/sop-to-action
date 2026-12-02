import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { attrFirst } from '../../src/core/sop.mjs';
import { createSynthesizer } from '../../src/index.mjs';
import { createNluReader } from '../../src/nlu/reader.mjs';

const { values } = parseArgs({ options: {
  archive: { type: 'string', default: fileURLToPath(new URL('../wire/last-run.json', import.meta.url)) },
  reader: { type: 'string' },
  strategy: { type: 'string' },
  'include-turns': { type: 'boolean' },
} });

const sha = (value) => createHash('sha256').update(value).digest('hex');
const asError = (err) => err instanceof Error ? err.message : String(err);

function turnsFrom(id, transcript) {
  if (!Array.isArray(transcript) || !transcript.length) throw new Error(`No transcript for case ${id}.`);
  return transcript.map(({ n, user }, index) => {
    if (typeof user !== 'string') throw new Error(`Missing user text in ${id}, turn ${n ?? index + 1}.`);
    return { n: n ?? index + 1, text: user };
  });
}

function transcripts(archive) {
  const results = archive.results ?? {};
  const resultKeys = Object.keys(results);
  if (resultKeys.length && resultKeys.every((id) => Array.isArray(results[id]?.transcript))) {
    return {
      reader: archive.nlu ?? null, strategy: archive.strategy ?? null,
      partitions: resultKeys.map((id) => ({ id, turns: turnsFrom(id, results[id].transcript) })),
    };
  }

  const reader = values.reader ?? (resultKeys.length === 1 ? resultKeys[0] : null);
  const cases = results[reader];
  if (!cases) throw new Error('Choose an archive reader with --reader.');

  const sourceStrategies = new Set(Object.values(cases).flatMap(Object.keys));
  const strategy = values.strategy
    ?? (sourceStrategies.has('wire') ? 'wire' : sourceStrategies.size === 1 ? [...sourceStrategies][0] : null);
  if (!sourceStrategies.has(strategy)) throw new Error('Choose an archive strategy with --strategy.');
  return {
    reader, strategy,
    partitions: Object.entries(cases).map(([id, entry]) => ({ id, turns: turnsFrom(id, entry[strategy]?.transcript) })),
  };
}

const archiveBytes = readFileSync(values.archive);
const archive = JSON.parse(values.archive.endsWith('.gz') ? gunzipSync(archiveBytes) : archiveBytes);
const corpus = transcripts(archive);
const options = { readings: 3, delta: 1, beam: 8, device: 'cpu' };
Object.assign(process.env, {
  SOP_NLU_BRAINVSS_READINGS: String(options.readings),
  SOP_NLU_BRAINVSS_DELTA: String(options.delta),
  SOP_NLU_BRAINVSS_BEAM: String(options.beam),
  SOP_NLU_BRAINVSS_DEVICE: options.device,
});
const nluRoot = fileURLToPath(new URL('../../../soplang-nlu/', import.meta.url));
const modelPath = process.env.SOP_NLU_BRAINVSS_MODEL ?? resolve(nluRoot, '.local-data/brainvss/model/current');
const modelFile = resolve(modelPath, 'model.pt');
const source = {
  nluRevision: existsSync(resolve(nluRoot, '.git'))
    ? execFileSync('git', ['-C', nluRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() : null,
  modelSha256: existsSync(modelFile) ? sha(readFileSync(modelFile)) : null,
};

const rows = [];
const captured = [];
let reader;
let startupError;
try {
  reader = await createNluReader({ strategy: 'brainvss' });
} catch (err) {
  startupError = asError(err);
}
const publicReader = {
  name: 'brainvss',
  async parse(header) {
    let proposal;
    try {
      proposal = reader ? await reader.parse(header)
        : { status: 'unavailable', candidates: [], error: startupError };
    } catch (err) {
      proposal = { status: 'error', candidates: [], error: asError(err) };
    }
    captured.push({ header, proposal });
    return proposal;
  },
};
let synth;
try {
  synth = await createSynthesizer({
    strategy: 'wire', seed: archive.seed, nluReader: publicReader, storage: 'memory',
  });
  for (const { id, turns } of corpus.partitions) {
    const session = synth.createSession();
    for (const { n, text } of turns) {
      captured.length = 0;
      let turn, turnError;
      try {
        turn = await session.turn(text);
      } catch (err) {
        turnError = asError(err);
      }
      if (captured.length > 1) throw new Error(`Multiple reader calls for ${id} turn ${n}`);
      const [call] = captured;
      const { proposal, header } = call ?? {};
      const status = proposal?.status ?? 'not_called';
      const sops = !call ? null : status === 'ok' ? proposal.candidates.map(({ sop }) => sop) : [];
      const distinct = sops ? new Set(sops).size : null;
      rows.push({
        case: id, turn: n, text,
        header: header ?? attrFirst(turn?.circuit.byType('wire.header')[0], 'text') ?? null,
        normalizedHeader: proposal?.normalizedText ?? null,
        normalizationRuleIds: proposal?.normalizationRuleIds ?? [],
        proposalStatus: status,
        candidateCount: distinct,
        rawCandidateCount: sops?.length ?? null,
        ...(proposal?.error && { proposalError: proposal.error }),
        ...(turnError && { turnError }),
      });
    }
    console.error(`[${rows.length}] ${id}`);
  }
} finally {
  try {
    await synth?.close();
  } finally {
    await reader?.close();
  }
}

const histogram = { 0: 0, 1: 0, 2: 0, 3: 0 };
const statuses = {};
const normalizationRules = {};
for (const { normalizationRuleIds } of rows) {
  for (const id of normalizationRuleIds) normalizationRules[id] = (normalizationRules[id] ?? 0) + 1;
}
for (const row of rows) {
  statuses[row.proposalStatus] = (statuses[row.proposalStatus] ?? 0) + 1;
  if (row.candidateCount !== null) histogram[row.candidateCount] = (histogram[row.candidateCount] ?? 0) + 1;
}
const report = {
  options, source,
  ...(startupError && { startupError }),
  corpus: {
    archive: values.archive, archivedReader: corpus.reader, archivedStrategy: corpus.strategy,
    seed: archive.seed, ...(archive.sampleSeed !== undefined && { sampleSeed: archive.sampleSeed }),
    cases: corpus.partitions.length, turns: rows.length,
    digest: sha(JSON.stringify(rows.map(({ case: id, turn, text }) => [id, turn, text]))),
  },
  boundaryReaderCalls: rows.length - (statuses.not_called ?? 0),
  availableReaderCalls: startupError ? 0 : rows.length - (statuses.not_called ?? 0),
  histogram, statuses,
  rawDuplicates: rows.reduce((sum, row) => sum + (row.rawCandidateCount ?? 0) - (row.candidateCount ?? 0), 0),
  multiple: rows.filter(({ candidateCount }) => candidateCount > 1).length,
  differentHeaderFromTurn: rows.filter((row) => row.header !== null && row.header !== row.text).length,
  normalizedHeaderChanges: rows.filter((row) => row.normalizedHeader !== null && row.normalizedHeader !== row.header).length,
  normalizationRules,
  publicTurnErrors: rows.filter((row) => row.turnError).length,
  ...(values['include-turns'] && { rows }),
};
console.log(JSON.stringify(report, null, 2));
