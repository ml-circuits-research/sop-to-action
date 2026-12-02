import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { attrFirst } from '../src/core/sop.mjs';
import { openKnowledgeStore } from '../src/knowledge-pack/store.mjs';
import { buildBrowser } from '../tools/knowledge/build-browser.mjs';

test('portable build retains independent Wikipedia evidence and rejects a wrong English projection atomically', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'sop-wikipedia-en-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const articles = join(directory, 'simplewiki.sop.gz');
  const englishArticles = join(directory, 'enwiki.sop.gz');
  const path = join(directory, 'portable.sqlite');
  const simple = '@simplewiki.1.description kb.record source=simplewiki source_id="https://simple.wikipedia.org/wiki/Sample%20Title" relation=description label="Sample Title" value="An article lead."\n';
  const english = '@enwiki.21.article_text kb.record source=enwiki source_id="https://en.wikipedia.org/wiki/Sample%20Title" relation=article_text label="Sample Title" value="An article lead.\\n\\nA separate section."\n';
  await writeFile(articles, gzipSync(simple));
  await writeFile(englishArticles, gzipSync(english));
  const options = { path, inputs: directory, articles, englishArticles, sources: [] };
  assert.deepEqual((await buildBrowser(options)).records, { simplewiki: 1, enwiki: 1 });
  const store = openKnowledgeStore({ storage: 'sqlite', path });
  try {
    const [text] = store.lookup('Sample Title', { relation: 'article_text' });
    assert.equal(text.id, 'enwiki.21.article_text');
    assert.equal(attrFirst(text, 'source_id'), 'https://en.wikipedia.org/wiki/Sample%20Title');
    assert.equal(attrFirst(text, 'value'), 'An article lead.\n\nA separate section.');
    const [lead] = store.lookup('Sample Title', { relation: 'description' });
    assert.equal(lead.id, 'simplewiki.1.description');
  } finally {
    store.close();
  }
  const before = await readFile(path);
  await writeFile(englishArticles, gzipSync(english.replace('relation=article_text', 'relation=description')));
  await assert.rejects(buildBrowser(options), /only English Wikipedia article text/u);
  assert.deepEqual(await readFile(path), before);
});
