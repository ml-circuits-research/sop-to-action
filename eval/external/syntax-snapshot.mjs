import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname } from 'node:path';
import { digest } from './sample.mjs';

const VERSION = 1;

function selectedTurns(selected) {
  return selected.flatMap(({ turns }) => turns);
}

function sampleDigest(selected) {
  return digest(JSON.stringify(selected.map(({ id, turns }) => [id, turns])));
}

function checkHeader({ version, pool, manifestDigest, percent, sampleSeed, nlu, reader, sample, parses }) {
  if (version !== VERSION || typeof pool !== 'string' || typeof manifestDigest !== 'string'
    || !Number.isFinite(percent) || typeof sampleSeed !== 'string' || !nlu || typeof nlu !== 'string'
    || !reader || typeof reader !== 'string' || typeof sample !== 'string' || !Array.isArray(parses)) {
    throw new Error('Invalid syntax snapshot header');
  }
}

function isParse(entry) {
  return entry && (entry.sop === null || typeof entry.sop === 'string')
    && typeof entry.status === 'string' && entry.status.length > 0
    && Number.isSafeInteger(entry.candidates) && entry.candidates >= 0 && entry.candidates <= 0xffffffff;
}

export function loadSyntaxSnapshot(path) {
  const snapshot = JSON.parse(readFileSync(path, 'utf8'));
  checkHeader(snapshot);
  if (!snapshot.parses.every(isParse) || snapshot.parseDigest !== digest(JSON.stringify(snapshot.parses))) {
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
      const entry = { sop: parsed.sop ?? null, status: parsed.status, candidates: parsed.candidates?.length };
      if (!isParse(entry)) throw new Error('Invalid reader response for syntax snapshot');
      parses.push(entry);
      return parsed;
    }),
    close: () => reader.close(),
    save(path, binding) {
      this.finish();
      const snapshot = {
        version: VERSION, ...binding, reader: reader.name, sample: sampleDigest(selected), parses,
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
    const { sop, status, candidates } = snapshot.parses[offset];
    return { sop, status, candidateCount: candidates };
  });
}
