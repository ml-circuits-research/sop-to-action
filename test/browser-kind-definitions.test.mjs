import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { attrFirst } from '../src/core/sop.mjs';
import { openKnowledgeStore } from '../src/knowledge-pack/store.mjs';
import { buildBrowser } from '../tools/knowledge/build-browser.mjs';

test('portable build retains distinct WordNet senses and rejects an unrelated definition stream atomically', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'sop-wordnet-kind-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const articles = join(directory, 'wiki.sop.gz');
  const definitions = join(directory, 'definitions.sop.gz');
  const path = join(directory, 'portable.sqlite');
  await writeFile(articles, gzipSync('@simplewiki.1.description kb.record source=simplewiki source_id="https://simple.wikipedia.org/wiki/Bank" relation=description label="Bank" value="An article lead."\n'));
  const senseRows = [
    ['00001740', 'ground sloping beside water'],
    ['00001800', 'a financial institution'],
  ];
  const stream = senseRows.map(([offset, value]) =>
    `@wordnet31.${offset}001.kind_definition kb.record source=wordnet31 source_id="urn:wordnet:3.1:sense:n:${offset}:1:bank" relation=kind_definition label="bank" value="${value}"`).join('\n') + '\n';
  await writeFile(definitions, gzipSync(stream));
  const options = { path, inputs: directory, articles, definitions, sources: [] };
  const result = await buildBrowser(options);
  assert.deepEqual(result.records, { simplewiki: 1, wordnet31: 2 });
  const store = openKnowledgeStore({ storage: 'sqlite', path });
  try {
    const records = store.lookup('bank', { relation: 'kind_definition', limit: 8 });
    assert.deepEqual(records.map((row) => attrFirst(row, 'source_id')), senseRows.map(([offset]) =>
      `urn:wordnet:3.1:sense:n:${offset}:1:bank`));
    assert.deepEqual(records.map((row) => attrFirst(row, 'value')), senseRows.map(([, value]) => value));
    assert.equal(store.lookup('bank', { relation: 'description', limit: 8 }).length, 1);
  } finally {
    store.close();
  }
  const before = await readFile(path);
  await writeFile(definitions, gzipSync(stream.replaceAll('relation=kind_definition', 'relation=definition')));
  await assert.rejects(buildBrowser(options), /only projected WordNet kind definitions/u);
  assert.deepEqual(await readFile(path), before);
});
