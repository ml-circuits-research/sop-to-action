import { createHash, randomUUID } from 'node:crypto';
import { constants, copyFileSync, createReadStream, existsSync, linkSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import { withBrowserPackLock } from './browser-lock.mjs';
import { ingestSopCatalog, readCatalogManifest } from './sop-catalog.mjs';

const data = fileURLToPath(new URL('../../knowledge/data/', import.meta.url));
const catalogPath = fileURLToPath(new URL('../../knowledge/sources/sop-catalog.json', import.meta.url));
const versionOneSha = '1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84';
const digest = async path => {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
};

export async function stageBrowserCatalog({ base, path, baseSha256, sopManifest = catalogPath, maxBytes = 1024 ** 3 }) {
  if (existsSync(path) || resolve(base) === resolve(path)) throw new Error('Expected an unused staged database path');
  const catalog = readCatalogManifest(sopManifest);
  let db;
  let created = false;
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new TypeError('Invalid browser byte budget');
  try {
    copyFileSync(base, path, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE);
    created = true;
    if (await digest(path) !== baseSha256) throw new Error('Staged copy does not match the pinned browser base');
    db = new DatabaseSync(path);
    if (db.prepare('PRAGMA user_version').get().user_version !== 1 || db.prepare(
      "SELECT count(*) AS n FROM sqlite_schema WHERE type='table' AND name IN ('graph_sources','records','edge','preferred_label')"
    ).get().n !== 4) throw new Error('Expected the version-one browser base');
    const pages = Math.floor(maxBytes / db.prepare('PRAGMA page_size').get().page_size);
    if (statSync(path).size > maxBytes) throw new Error('Browser base exceeds byte budget');
    db.exec('PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA max_page_count=' + pages);
    const installed = ingestSopCatalog(db, catalog);
    if (db.prepare('PRAGMA quick_check').get().quick_check !== 'ok') throw new Error('Upgraded browser pack failed integrity check');
    db.close();
    db = undefined;
    const bytes = statSync(path).size;
    if (bytes > maxBytes) throw new Error('Upgraded browser pack exceeds byte budget');
    return { bytes, sqliteSha256: await digest(path), format: 2, catalog: installed };
  } catch (error) {
    db?.close();
    if (created) rmSync(path, { force: true });
    throw error;
  }
}

export async function upgradeBrowserPack({ directory = data, source, sopManifest = catalogPath, archiveOnly = false } = {}) {
  const active = join(directory, 'browser.sqlite');
  const activeManifest = join(directory, 'browser-manifest.json');
  const historical = join(directory, 'browser-v1.sqlite');
  const historicalManifest = join(directory, 'browser-v1-manifest.json');
  const pending = active + '-manifest.pending';
  return withBrowserPackLock(active, async () => {
    const manifestBytes = readFileSync(existsSync(historicalManifest) ? historicalManifest : activeManifest);
    const historicalFacts = JSON.parse(manifestBytes);
    if (historicalFacts.sqliteSha256 !== versionOneSha) throw new Error('Missing the exact version-one browser manifest');

    if (!archiveOnly) {
      const installed = existsSync(active) ? await digest(active) : undefined;
      const known = JSON.parse(readFileSync(activeManifest)).sqliteSha256;
      if (existsSync(pending)) {
        const expected = JSON.parse(readFileSync(pending)).sqliteSha256;
        if (installed === expected) renameSync(pending, activeManifest);
        else if (installed === undefined || installed === known) rmSync(pending);
        else throw new Error('Active browser digest matches neither manifest after an interrupted install');
      } else if (installed !== undefined && installed !== known) {
        throw new Error('Active browser pack does not match its manifest');
      }
    }

    const base = source ?? (existsSync(historical) ? historical : active);
    if (base !== historical && await digest(base) !== versionOneSha) {
      throw new Error('Selected version-one source is not the exact pinned browser pack');
    }
    if (!existsSync(historical)) {
      if (dirname(resolve(base)) === resolve(directory)) linkSync(base, historical);
      else {
        const copy = historical + '.part-' + randomUUID();
        try {
          copyFileSync(base, copy, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE);
          if (await digest(copy) !== versionOneSha) throw new Error('Historical copy has a different digest');
          linkSync(copy, historical);
        } finally { rmSync(copy, { force: true }); }
      }
    }
    if (await digest(historical) !== versionOneSha) throw new Error('Version-one historical snapshot differs from its manifest');
    if (!existsSync(historicalManifest)) writeFileSync(historicalManifest, manifestBytes, { flag: 'wx' });
    if (archiveOnly) return historicalFacts;

    const staged = active + '-part-' + randomUUID();
    const stagedManifest = staged + '-manifest';
    try {
      const current = await stageBrowserCatalog({ base: historical, path: staged,
        baseSha256: versionOneSha, sopManifest, maxBytes: historicalFacts.maxBytes });
      const release = { ...historicalFacts, ...current, baseSqliteSha256: versionOneSha };
      writeFileSync(stagedManifest, JSON.stringify(release, null, 2) + '\n', { flag: 'wx', flush: true });
      renameSync(stagedManifest, pending);
      renameSync(staged, active);
      renameSync(pending, activeManifest);
      return release;
    } finally {
      rmSync(staged, { force: true });
      rmSync(stagedManifest, { force: true });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { source: { type: 'string' }, 'stage-only': { type: 'string' },
    'sop-manifest': { type: 'string' } } });
  const selected = values.source ?? (existsSync(join(data, 'browser-v1.sqlite')) ? join(data, 'browser-v1.sqlite') : join(data, 'browser.sqlite'));
  const sopManifest = values['sop-manifest'];
  const result = values['stage-only']
    ? await stageBrowserCatalog({ base: selected, path: values['stage-only'], baseSha256: versionOneSha, sopManifest })
    : await upgradeBrowserPack({ source: selected, sopManifest });
  console.log(JSON.stringify(result, null, 2));
}
