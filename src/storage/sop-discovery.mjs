import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { attrFirst, attrValues } from '../core/sop.mjs';

export const DEFAULT_KNOWLEDGE_DIR = fileURLToPath(
  new URL('../../../sop-knowledge-worlds/docs/worlds', import.meta.url),
);

/** Root of the managed local knowledge domains (`knowledge/knowledge/<domain>/`). */
export const DEFAULT_DOMAINS_ROOT = fileURLToPath(
  new URL('../../knowledge/knowledge', import.meta.url),
);

export const DEFAULT_CULTURE_DIR = fileURLToPath(
  new URL('../../knowledge/knowledge/culture', import.meta.url),
);

export const DEFAULT_PRACTICAL_DIR = fileURLToPath(
  new URL('../../knowledge/knowledge/practical', import.meta.url),
);

/** Repository root (stable base for `local/...` relPath keys of explicit local world files). */
const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));

/**
 * Generic domain discovery: list the knowledge domain subdirectories of `root`
 * (e.g. `culture`, `practical`, or any new `knowledge/knowledge/<newdomain>/` folder).
 * Any domain folder dropped under the root is picked up automatically — zero code changes.
 */
export function discoverDomains(root = DEFAULT_DOMAINS_ROOT) {
  const abs = resolve(root);
  if (!existsSync(abs)) return [];
  return readdirSync(abs, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

const skwWorldsCache = new Map();

function discoverSkwWorldDirs(knowledgeDir) {
  const root = resolve(knowledgeDir);
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith('k.'))
    .map((entry) => entry.name)
    .sort();
}

/**
 * Discover the published `k.*` worlds of the sop-knowledge-worlds catalog from its
 * `index.json` (authoritative list of every published world; falls back to listing
 * the `k.*` world directories when the catalog file is unavailable).
 * Adding a new SKW world requires zero code changes here.
 */
export function discoverSkwWorlds(knowledgeDir = DEFAULT_KNOWLEDGE_DIR) {
  const dir = resolve(knowledgeDir);
  if (skwWorldsCache.has(dir)) return [...skwWorldsCache.get(dir)];
  let worlds = null;
  try {
    const indexPath = join(dir, 'index.json');
    if (existsSync(indexPath)) {
      const catalog = JSON.parse(readFileSync(indexPath, 'utf8'));
      const ids = (catalog.worlds || [])
        .map((w) => w?.id)
        .filter((id) => typeof id === 'string' && id.startsWith('k.'));
      if (ids.length) worlds = [...new Set(ids)].sort();
    }
  } catch {
    worlds = null;
  }
  if (!worlds) worlds = discoverSkwWorldDirs(dir);
  skwWorldsCache.set(dir, worlds);
  return [...worlds];
}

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
  'k.kinds',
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
  if (worldName === 'k.kinds') return ['kind.sop', 'classes.sop', 'diet.sop', 'origin.sop'].includes(fileName);
  if (fileName.startsWith('frequency-') || fileName.startsWith('given-names-')) return false;
  if (worldName === 'k.attributes' && (fileName.startsWith('same-') || fileName.startsWith('drawn-'))) {
    return false;
  }
  return true;
}

/**
 * Walk one local domain folder recursively, collecting every `.sop` file (dot-directories are
 * skipped). The folder tree is the shard namespace: a file at `<domain>/dolly/open-qa/0001.sop`
 * gets shardId `<domain>/dolly/open-qa/0001`, so shards may be grouped in nested folders per
 * source/category without any code change here.
 */
function addLocalDirShards(files, dirPath, relPrefix, shardPrefix, worldName) {
  if (!dirPath || !existsSync(resolve(dirPath))) return;
  const walk = (current, relDir) => {
    const entries = readdirSync(current, { withFileTypes: true })
      .filter((entry) => !entry.name.startsWith('.'))
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      const absPath = join(current, entry.name);
      if (entry.isDirectory()) {
        walk(absPath, relDir ? `${relDir}/${entry.name}` : entry.name);
        continue;
      }
      if (!entry.name.endsWith('.sop')) continue;
      const st = statSync(absPath);
      if (!st.isFile()) continue;
      const relPath = relDir ? `${relDir}/${entry.name}` : entry.name;
      files.push({
        relPath: `${relPrefix}/${relPath}`,
        absPath,
        shardId: `${shardPrefix}/${relPath.slice(0, -4)}`,
        role: 'fact',
        world: worldName,
        size: st.size,
        mtimeMs: st.mtimeMs,
      });
    }
  };
  walk(resolve(dirPath), '');
}

/**
 * Discover all primary `.sop` knowledge & lexical files (ZERO JSON files read).
 * Local knowledge domains are discovered generically via `discoverDomains(domainsRoot)`
 * (`knowledge/knowledge/<domain>/` — any new domain folder is picked up automatically), and
 * every domain is walked recursively, so shards may live in nested source/category folders;
 * explicit `cultureDir`/`practicalDir` options override their domain's folder while
 * keeping the stable `culture/...` / `practical/...` relPath & shardId prefixes.
 * Returns [{ relPath, absPath, shardId, role, world, size, mtimeMs }].
 */
export function discoverSopSources({
  knowledgeDir = DEFAULT_KNOWLEDGE_DIR,
  domainsRoot = DEFAULT_DOMAINS_ROOT,
  cultureDir,
  practicalDir,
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

  // Generic local knowledge domains: any folder under domainsRoot is a domain.
  // Explicit cultureDir/practicalDir options override their domain folder (stable prefixes kept).
  const domainOverrides = { culture: cultureDir, practical: practicalDir };
  const domains = discoverDomains(domainsRoot);
  for (const domain of domains) {
    const dir = domainOverrides[domain] || join(resolve(domainsRoot), domain);
    addLocalDirShards(files, dir, domain, domain, `k.${domain}`);
  }
  for (const [domain, dir] of Object.entries(domainOverrides)) {
    if (dir && !domains.includes(domain)) {
      addLocalDirShards(files, dir, domain, domain, `k.${domain}`);
    }
  }

  for (const lw of localWorlds) {
    const absPath = resolve(lw);
    if (!existsSync(absPath)) continue;
    const st = statSync(absPath);
    if (!st.isFile()) continue;
    const rel = relative(REPO_ROOT, absPath).replace(/\\/g, '/');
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
  const primaryName = nameVals[0]
    ? nameVals[0].trim().toLowerCase()
    : (attrFirst(wire, 'topic', '').trim().toLowerCase() || attrFirst(wire, 'word', '').toLowerCase());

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
  if (wire.type === 'k.practical.qa') {
    for (const kw of attrValues(wire, 'keywords')) {
      addPhraseTokens(kw);
      for (const hp of kw.split('-')) addPhraseTokens(hp);
    }
    addPhraseTokens(attrFirst(wire, 'topic', ''));
  }
  if (wire.type === 'topic.bridge') {
    addPhraseTokens(attrFirst(wire, 'word', ''));
  }

  return {
    entityKey: primaryName,
    tokens: [...tokens],
  };
}
