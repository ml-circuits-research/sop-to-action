import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { resolvePinnedBrowserPack } from '../src/pinned-browser-pack.mjs';

function createPack(path, version) {
  const db = new DatabaseSync(path);
  try {
    db.exec('CREATE TABLE records (label TEXT PRIMARY KEY, value TEXT NOT NULL)');
    db.prepare('INSERT INTO records VALUES (?, ?)').run('capital', version);
  } finally {
    db.close();
  }
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function lookup(path) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    return db.prepare('SELECT value FROM records WHERE label = ?').get('capital').value;
  } finally {
    db.close();
  }
}

test('the same digest-pinned lookup works after switching the canonical browser pack', async t => {
  const temp = mkdtempSync(join(tmpdir(), 'pinned-browser-pack-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const directory = pathToFileURL(temp + sep);
  const canonical = new URL('browser.sqlite', directory);
  const archive = new URL('browser-v1.sqlite', directory);
  const expected = createPack(canonical, 'old value');
  const resolve = digest => resolvePinnedBrowserPack(digest, { directory });

  const before = await resolve(expected);
  assert.equal(before.href, canonical.href);
  assert.equal(lookup(before), 'old value');

  renameSync(canonical, archive);
  const newDigest = createPack(canonical, 'current value');
  const after = await resolve(expected);
  assert.equal(after.href, archive.href);
  assert.equal(lookup(after), 'old value');
  assert.equal(lookup(await resolve(newDigest)), 'current value');

  await assert.rejects(resolve('0'.repeat(64)), /browser\.sqlite.*browser-v1\.sqlite/u);
  rmSync(archive);
  await assert.rejects(resolve(expected), /browser-v1\.sqlite \(missing\)/u);
});
