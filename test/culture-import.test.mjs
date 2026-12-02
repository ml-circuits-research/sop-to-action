import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCultureImport } from '../src/ingest/import-culture.mjs';
import { parseSop } from '../src/core/sop.mjs';

function fixture(t) {
  const outputDir = mkdtempSync(join(tmpdir(), 's2a-culture-import-'));
  t.after(() => rmSync(outputDir, { recursive: true, force: true }));
  const files = ['history', 'science'].map((domain) => join(outputDir, `${domain}.sop`));
  files.forEach((file, i) => writeFileSync(file, `# Existing shard ${i}\n`));
  const snapshot = () => files.map((file) => readFileSync(file, 'utf8'));
  return { outputDir, snapshot };
}

function summary(title, qid) {
  return Response.json({
    title,
    extract: `${title} is a culture topic with a sufficiently long description.`,
    ...(qid ? { wikibase_item: qid } : {}),
  });
}

test('culture import retries HTTP 429/5xx and preserves every shard on exhaustion', async (t) => {
  const { outputDir, snapshot } = fixture(t);
  const before = snapshot();
  const statuses = [429, 503, 503];
  const fetch = t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/Renaissance')) return summary('Renaissance');
    return new Response(null, { status: statuses.shift() });
  });

  await assert.rejects(
    runCultureImport({ outputDir, catalog: { history: ['Renaissance'], science: ['Gravity'] } }),
    /page\/summary\/Gravity after 3 attempt\(s\): HTTP 503/,
  );
  assert.equal(fetch.mock.callCount(), 4);
  assert.deepEqual(snapshot(), before);
});

test('culture import rejects a Wikidata API error or incomplete entity response without writing', async (t) => {
  const { outputDir, snapshot } = fixture(t);
  const before = snapshot();
  const responses = [
    { error: { code: 'maxlag' } },
    { success: 1, entities: {} },
    { success: 1, entities: {} },
  ];
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/Renaissance')) return summary('Renaissance', 'Q4692');
    return Response.json(responses.shift());
  });

  await assert.rejects(
    runCultureImport({ outputDir, catalog: { history: ['Renaissance'] } }),
    /wikidata\.org.*after 3 attempt\(s\): Incomplete Wikidata entity response/,
  );
  assert.equal(responses.length, 0);
  assert.deepEqual(snapshot(), before);
});

test('culture import distinguishes missing titles from route errors and refuses an empty replacement', async (t) => {
  const { outputDir, snapshot } = fixture(t);
  const before = snapshot();
  const routeError = { type: 'https://mediawiki.org/wiki/HyperSwitch/errors/not_found#route' };
  let missingBody = routeError;
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/Renaissance')) return summary('Renaissance', 'Q4692');
    if (url.includes('wikidata.org')) return Response.json({ success: 1, entities: { Q4692: { id: 'Q4692', missing: '' } } });
    return Response.json(missingBody, { status: 404 });
  });

  await assert.rejects(
    runCultureImport({ outputDir, catalog: { history: ['Renaissance', 'Missing title'] } }),
    /HTTP 404 without a recognized missing-page response/,
  );
  assert.deepEqual(snapshot(), before);

  missingBody = { status: 404, type: 'Internal error' };
  await assert.rejects(
    runCultureImport({ outputDir, catalog: { history: ['Renaissance'], science: ['Missing title'] } }),
    /Wikipedia returned no summaries for existing culture shard science/,
  );
  assert.deepEqual(snapshot(), before);

  const result = await runCultureImport({ outputDir, catalog: { history: ['Renaissance', 'Missing title'] } });
  assert.equal(result.totalItems, 1);
  assert.deepEqual(parseSop(snapshot()[0]).map((wire) => wire.id), ['k.cul.renaissance']);
  assert.equal(snapshot()[1], before[1]);
});

test('culture import leaves disambiguation headings and dependent sentences out of lead facts', async (t) => {
  const { outputDir, snapshot } = fixture(t);
  const extracts = {
    Phenomenology: 'Phenomenology may refer to:',
    Cinema: 'Cinema may refer to movie theater or film.',
    Community: 'These settled communities built permanent structures.',
    Navigation: 'Navigation allows sailors to establish their location.',
  };
  t.mock.method(globalThis, 'fetch', async (url) => {
    const title = url.split('/').at(-1);
    return Response.json({ title, extract: extracts[title] });
  });
  await runCultureImport({ outputDir, catalog: { history: Object.keys(extracts) } });
  const withLead = parseSop(snapshot()[0]).filter((wire) => wire.attrs.lead_fact);
  assert.deepEqual(withLead.map((wire) => wire.id), ['k.cul.navigation']);
});
