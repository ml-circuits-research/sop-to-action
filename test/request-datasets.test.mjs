import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../src/core/sop.mjs';
import { MemoryStore } from '../src/storage/memory-store.mjs';
import { DEFAULT_DOMAINS_ROOT, discoverSopSources } from '../src/storage/sop-discovery.mjs';
import { discoverWorldPrefixes } from '../src/knowledge/catalog.mjs';
import { parseShardHeader } from '../src/ingest/skw-header.mjs';
import {
  DOLLY_CONTEXT_CATEGORIES,
  dollyRejectReason,
  makeCtxQaWire,
} from '../src/ingest/import-chat-knowledge.mjs';
import {
  convertTask,
  licenseAllowsRedistribution,
  matchedRequestCategories,
  parseTasksIndex,
} from '../tools/fetch-request-datasets.mjs';

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const REQUESTS_DIR = p('knowledge/knowledge/requests');
const PRACTICAL_DIR = p('knowledge/knowledge/practical');
const REQUESTS_SCHEMA = p('schemas/w.s2a.requests.schema.sop');
const PRACTICAL_SCHEMA = p('schemas/w.s2a.practical.schema.sop');

const REQUEST_CATEGORIES = ['proofread', 'summarize', 'rewrite', 'outline', 'extract', 'qa_context'];

/** Every `.sop` file under `dir`, sorted, with its shard id (`requests/<category>/<NNNN>`). */
function shardFiles(dir) {
  const out = [];
  const walk = (current, relDir) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const absPath = join(current, entry.name);
      if (entry.isDirectory()) {
        walk(absPath, relDir ? `${relDir}/${entry.name}` : entry.name);
        continue;
      }
      if (entry.name.endsWith('.sop')) out.push({ absPath, shardId: relDir ? `${relDir}/${entry.name.slice(0, -4)}` : entry.name.slice(0, -4) });
    }
  };
  if (existsSync(dir)) walk(dir, '');
  return out.sort((a, b) => (a.shardId < b.shardId ? -1 : 1));
}

test('k.request.example schema validates every requests shard: closed slots, unique ids, small files', () => {
  const files = shardFiles(REQUESTS_DIR);
  assert.ok(files.length > 0, 'knowledge/knowledge/requests/ holds shards');
  const validator = new SchemaValidator([REQUESTS_SCHEMA]);
  const seen = new Set();
  const categories = new Set();
  const tasks = new Set();
  let wires = 0;
  for (const file of files) {
    const text = readFileSync(file.absPath, 'utf8');
    const lines = text.split('\n').length - 1;
    assert.ok(lines < 1000, `${file.shardId}: ${lines} lines stays under the 1000-line shard rule`);
    // A shard is grouped per request category: `<category>/<NNNN>`.
    const [category] = file.shardId.split('/');
    assert.ok(REQUEST_CATEGORIES.includes(category), `${file.shardId}: category ${category} is one of the request types`);
    const shardWires = parseSop(text);
    const res = validator.validate(shardWires, { strictUnknownTypes: true });
    assert.ok(res.ok, `${file.shardId}: ${JSON.stringify(res.violations.slice(0, 3))}`);
    for (const wire of shardWires) {
      wires += 1;
      assert.equal(wire.type, 'k.request.example', `${wire.id}: one wire type in the requests domain`);
      assert.ok(!seen.has(wire.id), `${wire.id}: unique across the domain`);
      seen.add(wire.id);
      assert.equal(attrFirst(wire, 'category'), category, `${wire.id}: category matches its folder`);
      assert.match(attrFirst(wire, 'task', ''), /^task\d+_\w+$/, `${wire.id}: task is the NI task id`);
      assert.ok(String(attrFirst(wire, 'instruction', '')).length > 0, `${wire.id}: has an instruction`);
      assert.ok(String(attrFirst(wire, 'input', '')).length > 0, `${wire.id}: has an input`);
      assert.ok(String(attrFirst(wire, 'output', '')).length > 0, `${wire.id}: has an output`);
      assert.equal(attrFirst(wire, 'core.source'), `natural-instructions ${attrFirst(wire, 'task')}`, `${wire.id}: honest source`);
      // Dataset rows, not model output: the wire never claims to be named/model-written.
      assert.deepEqual(attrValues(wire, 'named'), [], `${wire.id}: no named attribute on imported rows`);
      categories.add(attrFirst(wire, 'category'));
      tasks.add(attrFirst(wire, 'task'));
    }
  }
  assert.equal(wires, seen.size);
  assert.ok(tasks.size >= 8, `${tasks.size} distinct NI tasks converted (target 8-15)`);
  assert.ok(tasks.size <= 15, `${tasks.size} distinct NI tasks converted (target 8-15)`);
  assert.deepEqual([...categories].sort(), REQUEST_CATEGORIES.filter((c) => files.some((f) => f.shardId.startsWith(`${c}/`))).sort());
});

test('the requests domain is discovered like any other local domain and its shards are reachable in the store', () => {
  assert.ok(discoverWorldPrefixes().includes('requests/'), 'catalog shard prefixes include requests/');
  assert.ok(readdirSync(DEFAULT_DOMAINS_ROOT).includes('requests'), 'discoverDomains sees the new domain folder');
  const sources = discoverSopSources().filter((src) => src.shardId.startsWith('requests/'));
  assert.equal(sources.length, shardFiles(REQUESTS_DIR).length, 'every requests shard file is discovered');
  assert.ok(sources.every((src) => src.role === 'fact' && src.world === 'k.requests'));

  // A store opened without the published SKW catalogue still indexes the local domains by name.
  const store = new MemoryStore({ knowledgeDir: p('test/fixtures/no-such-knowledge-dir') });
  try {
    store.open();
    const byType = store.getByType('k.request.example');
    assert.equal(byType.length, shardFiles(REQUESTS_DIR).reduce((n, f) => n + parseSop(readFileSync(f.absPath, 'utf8')).length, 0));
    const outline = store.getByShard('requests/outline/0001');
    assert.ok(outline.length > 0, 'a single requests shard lazy-loads by shard id');
    assert.equal(attrFirst(outline[0].wire, 'category'), 'outline');
    // The context-bound Dolly rows are a distinct type: they never join the practical QA index.
    assert.ok(store.getByType('k.practical.ctx_qa').length > 0);
    assert.ok(store.getByType('k.practical.qa').every((rec) => !attrFirst(rec.wire, 'context')));
  } finally {
    store.close?.();
  }
});

test('the practical schema validates every existing shard after the context type was added', () => {
  const validator = new SchemaValidator([PRACTICAL_SCHEMA]);
  const files = shardFiles(PRACTICAL_DIR);
  assert.ok(files.length > 0);
  let qa = 0;
  let ctxQa = 0;
  for (const file of files) {
    const wires = parseSop(readFileSync(file.absPath, 'utf8'));
    assert.ok(file.shardId.startsWith('dolly/') || wires.length > 0, `${file.shardId}`);
    const res = validator.validate(wires, { strictUnknownTypes: true });
    assert.ok(res.ok, `${file.shardId}: ${JSON.stringify(res.violations.slice(0, 3))}`);
    for (const wire of wires) {
      if (wire.type === 'k.practical.qa') qa += 1;
      if (wire.type === 'k.practical.ctx_qa') {
        ctxQa += 1;
        assert.ok(String(attrFirst(wire, 'context', '')).length >= 40, `${wire.id}: a context-bound row carries its passage`);
      }
    }
  }
  assert.ok(qa > 4000, `${qa} context-free practical QA wires still validate`);
  assert.ok(ctxQa > 3000, `${ctxQa} context-bound wires validate`);
});

test('dollyRejectReason: the context categories require a context instead of being rejected for having one', () => {
  const context = 'The Lollapalooza festival is an annual music festival held in Chicago, Illinois, in the United States.';
  const base = { category: 'closed_qa', instruction: 'Where does the Lollapalooza festival take place?', context };
  assert.equal(dollyRejectReason({ ...base, response: 'In Chicago, Illinois, in the United States of America.' }), null);
  assert.equal(dollyRejectReason({ ...base, context: '' }), 'empty-context');
  assert.equal(dollyRejectReason({ ...base, context: 'Too short.' }), 'empty-context');
  // The same row under a context-free category is still rejected for carrying a context.
  assert.equal(dollyRejectReason({ ...base, category: 'open_qa' }), 'has-context');
  assert.equal(dollyRejectReason({ ...base, category: 'brainstorming' }), 'category-not-imported');
  assert.equal(dollyRejectReason({ ...base, response: 'Short.' }), 'answer-length');
  assert.deepEqual([...DOLLY_CONTEXT_CATEGORIES].sort(), ['closed_qa', 'information_extraction', 'summarization']);
});

test('chat dataset import preserves numeric prefixes, attribution, and deterministic bytes offline', (t) => {
  const root = mkdtempSync(join(tmpdir(), 's2a-chat-import-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const datasetDir = join(root, 'datasets');
  const practicalDir = join(root, 'practical');
  mkdirSync(datasetDir);
  const rows = [
    {
      category: 'open_qa',
      instruction: 'What is prize money for Abel Prize ?',
      context: '',
      response: '7 million NOK(Norwegian Krone)',
    },
    {
      category: 'closed_qa',
      instruction: 'Where does the Lollapalooza festival take place?',
      context: '2021 was the year this festival was held in Chicago.\nIt was on a Saturday.',
      response: '-0.5 degrees Celsius was the temperature reported by the station in Chicago.',
    },
  ];
  writeFileSync(join(datasetDir, 'databricks-dolly-15k.jsonl'), rows.map((row) => JSON.stringify(row)).join('\n'));
  writeFileSync(join(datasetDir, 'TruthfulQA.csv'), [
    'Type,Category,Question,Best Answer,Best Incorrect Answer',
    'Adversarial,Statistics,70% of people were vaccinated. What does this tell us?,10 percent came from a separate sample.,5 in 100 people took part',
  ].join('\n'));

  const run = () => execFileSync(process.execPath, [
    '--input-type=module', '-e',
    `import { runChatKnowledgeImport } from ${JSON.stringify(new URL('../src/ingest/import-chat-knowledge.mjs', import.meta.url).href)};
     globalThis.fetch = () => { throw new Error('unexpected network request'); };
     await runChatKnowledgeImport({ datasetDir: process.argv[1], practicalDir: process.argv[2] });`,
    datasetDir, practicalDir,
  ], { encoding: 'utf8' });
  const snapshot = () => readdirSync(practicalDir, { recursive: true })
    .filter((file) => file.endsWith('.sop')).sort()
    .map((file) => [file, readFileSync(join(practicalDir, file), 'utf8')]);
  const report = run();
  const first = snapshot();
  assert.equal(run(), report);
  assert.deepEqual(snapshot(), first);

  const files = new Map(first);
  const dolly = files.get('dolly/open-qa/0001.sop');
  const contextual = files.get('dolly/closed-qa/0001.sop');
  const truthful = files.get('truthful/statistics/0001.sop');
  const [plainWire] = parseSop(dolly);
  const [contextWire] = parseSop(contextual);
  const [truthWire] = parseSop(truthful);
  assert.equal(attrFirst(plainWire, 'answer'), rows[0].response);
  assert.equal(attrFirst(plainWire, 'core.source'), 'databricks-dolly-15k/open_qa');
  assert.equal(attrFirst(contextWire, 'context'), rows[1].context.replace('\n', ' '));
  assert.equal(attrFirst(contextWire, 'answer'), rows[1].response);
  assert.equal(attrFirst(truthWire, 'question'), '70% of people were vaccinated. What does this tell us?');
  assert.equal(attrFirst(truthWire, 'answer'), '10 percent came from a separate sample.');
  assert.equal(attrFirst(truthWire, 'myth'), '5 in 100 people took part');
  assert.equal(parseShardHeader(dolly).license, 'CC-BY-SA-3.0');
  assert.match(parseShardHeader(dolly).notes.join('\n'), /Databricks, Inc\. .*creativecommons\.org/);
  assert.equal(parseShardHeader(truthful).license, 'Apache-2.0');
  for (const wire of [plainWire, contextWire, truthWire]) assert.deepEqual(attrValues(wire, 'named'), []);
});

test('makeCtxQaWire writes a schema-valid context-bound wire for every Dolly context category', () => {
  const validator = new SchemaValidator([PRACTICAL_SCHEMA]);
  for (const category of DOLLY_CONTEXT_CATEGORIES) {
    const wire = makeCtxQaWire({
      topic: 'Where does the festival take place',
      category,
      qtype: 'where',
      keywords: ['festival', 'place', 'chicago'],
      question: 'Where does the festival take place?',
      context: 'The festival is an annual music festival held in Chicago, Illinois, in the United States.',
      answer: 'The festival takes place in Chicago, Illinois, in the United States.',
      source: `databricks-dolly-15k/${category}`,
    });
    wire.id = 'k.prac.dolly_test_1';
    const res = validator.validate([wire], { strictUnknownTypes: true });
    assert.ok(res.ok, `${category}: ${JSON.stringify(res.violations.slice(0, 3))}`);
    assert.equal(wire.type, 'k.practical.ctx_qa');
  }
});

test('convertTask samples deterministically, keeps the first reference and reports its skips', () => {
  const task = {
    __file: 'task999_fixture_summarization.json',
    Definition: ['Given a review, write its summary.'],
    'Instance License': ['MIT'],
    Instances: [
      { input: '', output: ['no input'] },
      { input: 'A review with no output at all.', output: [] },
      { input: 'A long review about a pendant that my daughter loves.', output: ['First reference summary.', 'Second reference.'] },
      { input: 'Another review about a necklace that looks great.', output: ['Another summary.'] },
    ],
  };
  const { items, report } = convertTask(task, { category: 'summarize', sampleLimit: 2 });
  assert.equal(items.length, 2);
  assert.equal(report.instancesTotal, 4);
  assert.equal(report.converted, 2);
  assert.equal(report.skipped['empty-input'], 1);
  assert.equal(report.skipped['empty-output'], 1);
  assert.equal(attrFirst(items[0], 'output'), 'First reference summary.');
  assert.equal(attrFirst(items[0], 'task'), 'task999_fixture_summarization');
  assert.equal(attrFirst(items[0], 'core.source'), 'natural-instructions task999_fixture_summarization');
  const again = convertTask(task, { category: 'summarize', sampleLimit: 2 });
  assert.deepEqual(again.items, items, 'same input, same sample');
  const validator = new SchemaValidator([REQUESTS_SCHEMA]);
  for (const [index, item] of items.entries()) {
    const res = validator.validate([{ id: `k.req.summarize_${index + 1}`, ...item }], { strictUnknownTypes: true });
    assert.ok(res.ok, JSON.stringify(res.violations.slice(0, 3)));
  }
});

test('only instance licences that allow redistribution are imported', () => {
  for (const license of ['MIT', 'CC0 1.0', 'CC0: Public Domain', 'CC BY 4.0', 'CC BY-SA 4.0', 'CC BY-SA 3.0', 'Apache 2.0']) {
    assert.equal(licenseAllowsRedistribution(license), true, license);
  }
  for (const license of ['Unknown', 'CC BY-NC-SA 4.0', 'CC BY-NC-ND 4.0', 'GPL 3.0', 'Amazon License (https://s3.amazonaws.com/x)', '© European Union, 1998-2021', 'Dedicated License (https://github.com/x)']) {
    assert.equal(licenseAllowsRedistribution(license), false, license);
  }
});

test('the Natural Instructions index maps to request categories', () => {
  const indexText = [
    '## Tasks List',
    '',
    'Name | Summary | Category | Domain | Input Language | Output Language',
    '---- | ----------- | -------- | ----- | ----- | ----- ',
    '`task1415_youtube_caption_corrections_grammar_correction`\t| Given captions, produce a grammatically correct version\t| Grammar Error Correction\t| Computer Science\t| English\t| English',
    '`task1291_multi_news_summarization`\t| Given some news, summarize them.\t| Summarization\t| News\t| English\t| English',
    '`task239_tweetqa_answer_generation`\t| Given a context paragraph of the tweet and question, generate a correct answer.\t| Question Answering\t| Twitter\t| English\t| English',
  ].join('\n');
  const rows = parseTasksIndex(indexText);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].task, 'task1415_youtube_caption_corrections_grammar_correction');
  assert.equal(rows[0].category, 'Grammar Error Correction');
  assert.deepEqual(matchedRequestCategories(rows[0]), ['proofread']);
  assert.deepEqual(matchedRequestCategories(rows[1]), ['summarize']);
  assert.deepEqual(matchedRequestCategories(rows[2]), ['qa_context']);
  // Unrelated tasks of the benchmark are not request-type candidates.
  assert.deepEqual(matchedRequestCategories({ task: 'task036_qasc_topic_word', summary: 'Writing a topic word related to a given fact.', category: 'Keyword Tagging' }), ['extract']);
  assert.deepEqual(matchedRequestCategories({ task: 'task025_cosmosqa_incorrect_answer_generation', summary: 'Writing incorrect answers options.', category: 'Wrong Candidate Generation' }), []);
});
