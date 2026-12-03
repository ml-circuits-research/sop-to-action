import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname } from 'node:path';
import { digest } from './sample.mjs';

// Version 1 stored the full-turn parse only. A version 2 entry can additionally
// attest which prefix was parsed as a directive and where its supplied data begins.
const SOURCE_ENVELOPE_VERSION = 2;

function isAdmission(meta) {
  return meta && meta.type === 'source_envelope' && typeof meta.boundary === 'string' && meta.boundary.length > 0
    && [meta.directiveEnd, meta.passageStart, meta.passageEnd].every(Number.isSafeInteger)
    && meta.directiveEnd > 0 && meta.passageStart > meta.directiveEnd && meta.passageEnd >= meta.passageStart;
}

function selectedTurns(selected) {
  return selected.flatMap(({ turns }) => turns);
}

function sampleDigest(selected) {
  return digest(JSON.stringify(selected.map(({ id, turns }) => [id, turns])));
}

function checkHeader({ version, pool, manifestDigest, percent, sampleSeed, nlu, reader, sample, parses }) {
  if (![1, SOURCE_ENVELOPE_VERSION].includes(version) || typeof pool !== 'string' || typeof manifestDigest !== 'string'
    || !Number.isFinite(percent) || typeof sampleSeed !== 'string' || !nlu || typeof nlu !== 'string'
    || !reader || typeof reader !== 'string' || typeof sample !== 'string' || !Array.isArray(parses)) {
    throw new Error('Invalid syntax snapshot header');
  }
}

function isParse(entry, version) {
  const model = entry?.readerModel;
  const validModel = model === undefined || (model && typeof model.name === 'string' && model.name.length > 0
    && typeof model.sha256 === 'string' && /^[a-f0-9]{64}$/u.test(model.sha256));
  return validModel && entry && (entry.admission === undefined || (version === SOURCE_ENVELOPE_VERSION && isAdmission(entry.admission))) && (entry.sop === null || typeof entry.sop === 'string')
    && typeof entry.status === 'string' && entry.status.length > 0
    && Number.isSafeInteger(entry.candidates) && entry.candidates >= 0 && entry.candidates <= 0xffffffff;
}

export function loadSyntaxSnapshot(path) {
  const snapshot = JSON.parse(readFileSync(path, 'utf8'));
  checkHeader(snapshot);
  if (!snapshot.parses.every(entry => isParse(entry, snapshot.version)) || snapshot.parseDigest !== digest(JSON.stringify(snapshot.parses))) {
    throw new Error('Invalid syntax snapshot parses or checksum');
  }
  return snapshot;
}

function orderedReader(name, selected, parse) {
  const turns = selectedTurns(selected);
  let offset = 0;
  return {
    name,
    async parse(text) {
      if (offset >= turns.length || turns[offset] !== text) {
        throw new Error(`Syntax snapshot turn mismatch at position ${offset + 1}`);
      }
      const result = await parse(text, offset);
      offset++;
      return result;
    },
    finish() {
      if (offset !== turns.length) throw new Error(`Syntax snapshot processed ${offset} of ${turns.length} turns`);
    },
  };
}

export function recordingSyntaxReader(reader, selected) {
  const parses = [];
  return {
    ...orderedReader(reader.name, selected, async (text) => {
      const parsed = await reader.parse(text);
      const entry = { sop: parsed.sop ?? null, status: parsed.status, candidates: parsed.candidates?.length ?? parsed.candidateCount };
      if (parsed.admission !== undefined) entry.admission = { ...parsed.admission };
      if (parsed.readerModel !== undefined) entry.readerModel = { ...parsed.readerModel };
      if (!isParse(entry, SOURCE_ENVELOPE_VERSION)) throw new Error('Invalid reader response for syntax snapshot');
      parses.push(entry);
      return parsed;
    }),
    close: () => reader.close(),
    save(path, binding) {
      this.finish();
      const snapshot = {
        version: parses.some(p => p.admission !== undefined) ? SOURCE_ENVELOPE_VERSION : 1, ...binding, reader: reader.name, sample: sampleDigest(selected), parses,
        parseDigest: digest(JSON.stringify(parses)),
      };
      mkdirSync(dirname(path), { recursive: true });
      const temporary = path + '.part-' + randomUUID();
      try {
        writeFileSync(temporary, JSON.stringify(snapshot) + '\n');
        renameSync(temporary, path);
      } finally { rmSync(temporary, { force: true }); }
    },
  };
}

export function replaySyntaxReader(snapshot, selected, binding) {
  for (const [field, value] of Object.entries({ ...binding, sample: sampleDigest(selected) })) {
    if (snapshot[field] !== value) throw new Error(`Syntax snapshot ${field} mismatch`);
  }
  if (snapshot.parses.length !== selectedTurns(selected).length) throw new Error('Syntax snapshot turn count mismatch');
  return orderedReader(snapshot.reader, selected, async (_text, offset) => {
    const { sop, status, candidates, admission, readerModel } = snapshot.parses[offset];
    return { sop, status, candidateCount: candidates, ...(admission && { admission: { ...admission } }),
      ...(readerModel && { readerModel: { ...readerModel } }) };
  });
}
