import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { attrFirst, attrValues } from '../core/sop.mjs';

export const DEFAULT_KNOWLEDGE_DIR = fileURLToPath(
  new URL('../../../sop-knowledge-worlds/docs/worlds', import.meta.url),
);

export const DEFAULT_CULTURE_DIR = fileURLToPath(
  new URL('../../worlds/culture', import.meta.url),
);

export const CONVERSATIONAL_WORLDS = [
  'k.animals',
  'k.space',
  'k.geo',
  'k.food',
  'k.music',
  'k.people',
  'k.attributes',
  'k.parts',
  'k.scenes',
  'k.commonsense',
  'k.colours',
  'k.shapes',
  'k.feelings',
  'k.actions',
  'k.words',
];

export const LEXICAL_WORD_WORLDS = new Set([
  'k.animals',
  'k.geo',
  'k.space',
  'k.food',
  'k.attributes',
  'k.commonsense',
  'k.parts',
  'k.music',
]);

export function shouldIncludeShardFile(worldName, fileName) {
  if (!fileName.endsWith('.sop')) return false;
  if (fileName.startsWith('frequency-') || fileName.startsWith('given-names-')) return false;
  if (worldName === 'k.attributes' && (fileName.startsWith('same-') || fileName.startsWith('drawn-'))) {
    return false;
  }
  return true;
}

/**
 * Discover all primary `.sop` knowledge & lexical files (ZERO JSON files read).
 * Returns [{ relPath, absPath, shardId, role, world, size, mtimeMs }].
 */
export function discoverSopSources({
  knowledgeDir = DEFAULT_KNOWLEDGE_DIR,
  cultureDir = DEFAULT_CULTURE_DIR,
  localWorlds = [],
} = {}) {
  const files = [];
  const kRoot = resolve(knowledgeDir);

  if (existsSync(kRoot)) {
    for (const world of CONVERSATIONAL_WORLDS) {
      const shardsDir = join(kRoot, world, 'shards');
      if (!existsSync(shardsDir)) continue;
      const names = readdirSync(shardsDir).sort();
      for (const fname of names) {
        if (!shouldIncludeShardFile(world, fname)) continue;
        const absPath = join(shardsDir, fname);
        const st = statSync(absPath);
        if (!st.isFile()) continue;
        const base = fname.slice(0, -4);
        const isWordsFile = base === 'words';
        const role = isWordsFile
          ? (LEXICAL_WORD_WORLDS.has(world) ? 'lexical' : 'ignore_entity')
          : 'fact';
        files.push({
          relPath: `kw/${world}/shards/${fname}`,
          absPath,
          shardId: `${world}/shards/${base}`,
          role,
          world,
          size: st.size,
          mtimeMs: st.mtimeMs,
        });
      }
    }
  }

  if (cultureDir && existsSync(resolve(cultureDir))) {
    const cRoot = resolve(cultureDir);
    for (const fname of readdirSync(cRoot).sort()) {
      if (!fname.endsWith('.sop')) continue;
      const absPath = join(cRoot, fname);
      const st = statSync(absPath);
      if (!st.isFile()) continue;
      files.push({
        relPath: `culture/${fname}`,
        absPath,
        shardId: `culture/${fname.slice(0, -4)}`,
        role: 'fact',
        world: 'k.culture',
        size: st.size,
        mtimeMs: st.mtimeMs,
      });
    }
  }

  for (const lw of localWorlds) {
    const absPath = resolve(lw);
    if (!existsSync(absPath)) continue;
    const st = statSync(absPath);
    if (!st.isFile()) continue;
    const rel = relative(resolve(DEFAULT_CULTURE_DIR, '..', '..'), absPath).replace(/\\/g, '/');
    files.push({
      relPath: `local/${rel}`,
      absPath,
      shardId: `local:${absPath}`,
      role: 'local',
      world: 'local',
      size: st.size,
      mtimeMs: st.mtimeMs,
    });
  }

  return files;
}

export function sha256File(absPath) {
  return createHash('sha256').update(readFileSync(absPath)).digest('hex');
}

/** Extract normalized search/entity tokens for a parsed SOP wire without regexes. */
export function extractWireTokens(wire) {
  const tokens = new Set();
  const isWordSense = wire.type === 'k.words.sense';
  const nameVals = isWordSense ? attrValues(wire, 'word') : attrValues(wire, 'name');
  const primaryName = nameVals[0] ? nameVals[0].trim().toLowerCase() : '';

  const addPhraseTokens = (raw) => {
    const s = String(raw ?? '').trim().toLowerCase();
    if (!s) return;
    tokens.add(s);
    for (const part of s.split(/\s+/)) {
      if (part.length >= 2) tokens.add(part);
    }
  };

  for (const n of nameVals) addPhraseTokens(n);

  if (wire.type === 'k.geo.country') {
    for (const c of attrValues(wire, 'code')) addPhraseTokens(c);
    for (const f of attrValues(wire, 'formal')) addPhraseTokens(f);
  }
  if (wire.type === 'core.word') {
    for (const t of attrValues(wire, 'text')) addPhraseTokens(t);
    const ofVal = attrFirst(wire, 'of', '');
    if (ofVal.endsWith('.name')) addPhraseTokens(attrFirst(wire, 'means', ''));
  }
  if (wire.type === 'k.culture.item') {
    for (const field of ['creator', 'notable_work', 'era', 'field', 'country', 'cause', 'effect']) {
      for (const v of attrValues(wire, field)) addPhraseTokens(v);
    }
  }
  if (wire.type === 'topic.bridge') {
    addPhraseTokens(attrFirst(wire, 'word', ''));
  }

  return {
    entityKey: primaryName || (attrFirst(wire, 'word', '').toLowerCase()),
    tokens: [...tokens],
  };
}
