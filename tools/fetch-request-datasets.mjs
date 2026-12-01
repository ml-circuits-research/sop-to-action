#!/usr/bin/env node
/**
 * Request-type example data: selective download of allenai/natural-instructions task files plus
 * conversion into the SOP `requests` knowledge domain (`knowledge/knowledge/requests/<category>/`).
 *
 *   node tools/fetch-request-datasets.mjs            # download the selected tasks, convert, write the manifest
 *   node tools/fetch-request-datasets.mjs --list     # only show the discovery table (no download)
 *   node tools/fetch-request-datasets.mjs --limit 50 # at most 50 sampled instances per task
 *
 * Why a selection and not the whole benchmark: Natural Instructions ships ~1600 task files, several
 * of them larger than a megabyte of unrelated prompts. The downloader asks `tasks/README.md` (the
 * authoritative index of the repo: name | summary | category | domain | languages) which tasks match
 * the request types this repository cares about (proofread, summarize, rewrite, outline, extract,
 * qa_context), then keeps only the reviewed shortlist in `SELECTED_TASKS` — every entry was checked
 * against its own task file for the two hard filters below.
 *
 * Hard filters (both honest, both reported in the manifest):
 * - **licence**: the repo data (task definitions) is Apache-2.0, but README states that "the
 *   instances of each tasks are subject to the license under which the original dataset was
 *   released", available in the `Instance License` field. Only instance licences that allow
 *   redistribution are imported (MIT, CC0/public domain, CC BY, CC BY-SA, Apache); NC/ND/Unknown/
 *   per-source bespoke licences are skipped, with `--allow-restricted` to opt in knowingly.
 * - **size**: a task file above `--max-bytes` (default 8 MiB) is skipped, so the cache and a single
 *   download stay bounded.
 *
 * The full task JSONs stay in `.cache/datasets/natural-instructions/tasks/` (git-ignored); only the
 * deterministic sample (`--limit`, default 200 instances per task) is converted to wires.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { writeVal } from '../src/core/sop.mjs';
import { writeTableShards } from '../src/ingest/import-chat-knowledge.mjs';

export const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
export const CACHE_DIR = join(REPO_ROOT, '.cache/datasets/natural-instructions');
export const TASK_CACHE_DIR = join(CACHE_DIR, 'tasks');
export const MANIFEST_FILE = join(CACHE_DIR, 'manifest.json');
export const REQUESTS_DIR = join(REPO_ROOT, 'knowledge/knowledge/requests');
export const REQUESTS_SCHEMA = join(REPO_ROOT, 'schemas/w.s2a.requests.schema.sop');

export const NI_RAW = 'https://raw.githubusercontent.com/allenai/natural-instructions/master';
export const NI_BRANCH = 'master';
export const INDEX_URL = `${NI_RAW}/tasks/README.md`;
export const TASK_URL = (fileName) => `${NI_RAW}/tasks/${fileName}.json`;

/** Wire type written by this tool. */
export const REQUEST_TYPE = 'k.request.example';
/** Header world label of the `requests` domain shards. */
export const REQUESTS_WORLD = 'k.requests';
/** Wires per shard file: a shard holds long inputs, so it stays well under the 1000-line rule. */
export const SHARD_SIZE = 300;
/** Default sampled instances per task. */
export const SAMPLE_LIMIT = 200;
/** Default largest task file this tool downloads. */
export const MAX_TASK_BYTES = 8 * 1024 * 1024;

/** Slot length caps keep a shard small: longer dataset rows are skipped, never truncated. */
export const CAPS = { instruction: 600, input: 3000, output: 1200 };

/**
 * The request types the request tools and the mining loop need examples of. `niCategories` match the
 * index `Category` column, `keywords` the `name`/`summary` text — discovery uses both, so a new NI
 * task of a known family shows up in `--list` without touching this file.
 */
export const REQUEST_CATEGORIES = {
  proofread: {
    niCategories: ['grammar error correction', 'spelling error detection', 'punctuation error detection', 'grammar error detection'],
    keywords: ['grammar', 'spelling', 'typo', 'misspell', 'proofread', 'punctuation'],
  },
  summarize: {
    niCategories: ['summarization'],
    keywords: ['summar'],
  },
  rewrite: {
    niCategories: ['paraphrasing', 'text simplification', 'style transfer', 'sentence perturbation', 'question rewriting'],
    keywords: ['paraphrase', 'rephrase', 'rewrite', 'simplif', 'style transfer'],
  },
  outline: {
    niCategories: ['question decomposition'],
    keywords: ['decompos', 'outline', 'steps'],
  },
  extract: {
    niCategories: ['information extraction', 'named entity recognition', 'keyword tagging', 'overlap extraction'],
    keywords: ['extract', 'entity', 'entities', 'keyphrase', 'keyphrase'],
  },
  qa_context: {
    // No category-only match: every QA task would qualify, so the summary must mention the passage.
    niCategories: [],
    keywords: ['context paragraph', 'passage and a question', 'passage and question', 'given a passage'],
  },
};

/**
 * The reviewed shortlist: one NI task file per request type(s), all English in/out, all with an
 * instance licence that allows redistribution, all inside the size budget.
 */
export const SELECTED_TASKS = [
  { file: 'task672_amazon_and_yelp_summarization_dataset_summarization', category: 'summarize', note: 'summary of a set of product reviews' },
  { file: 'task589_amazonfood_summary_text_generation', category: 'summarize', note: 'summary of one product review' },
  { file: 'task275_enhanced_wsc_paraphrase_generation', category: 'rewrite', note: 'paraphrase a sentence changing one aspect' },
  { file: 'task111_asset_sentence_simplification', category: 'rewrite', note: 'rewrite a sentence in simpler English' },
  { file: 'task927_yelp_negative_to_positive_style_transfer', category: 'rewrite', note: 'rewrite a review in the opposite sentiment' },
  { file: 'task176_break_decompose_questions', category: 'outline', note: 'break a question into the steps needed to answer it' },
  { file: 'task1452_location_entity_extraction_btc_corpus', category: 'extract', note: 'extract place mentions from a sentence' },
  { file: 'task1453_person_entity_extraction_btc_corpus', category: 'extract', note: 'extract person mentions from a sentence' },
  { file: 'task1410_dart_relationship_extraction', category: 'extract', note: 'extract RDF relationships from a sentence' },
  { file: 'task239_tweetqa_answer_generation', category: 'qa_context', note: 'answer a question about a context paragraph' },
  { file: 'task380_boolq_yes_no_question', category: 'qa_context', note: 'yes/no answer grounded in a passage' },
];

/**
 * Candidates that the index surfaces and this import deliberately leaves out. Kept next to the
 * tool so the decision is auditable instead of buried in a commit message.
 */
export const EXCLUDED_TASKS = [
  { file: 'task1557_jfleg_answer_generation', category: 'proofread', reason: 'licence: CC BY-NC-SA 4.0 (non-commercial)' },
  { file: 'task1415_youtube_caption_corrections_grammar_correction', category: 'proofread', reason: 'size: 11.8 MiB over the 8 MiB budget (licence MIT)' },
  { file: 'task1706_ljspeech_classification', category: 'proofread', reason: 'not a request/response pair: the output is the label True/False' },
  { file: 'task1572_samsum_summary', category: 'summarize', reason: 'licence: CC BY-NC-ND 4.0 (non-commercial, no derivatives)' },
  { file: 'task1355_sent_comp_summarization', category: 'summarize', reason: 'licence: Unknown' },
  { file: 'task1658_billsum_summarization', category: 'summarize', reason: 'size: 49 MiB over the 8 MiB budget (licence CC0 1.0)' },
  { file: 'task1290_xsum_summarization', category: 'summarize', reason: 'size: 16.4 MiB over the 8 MiB budget (licence MIT)' },
  { file: 'task511_reddit_tifu_long_text_summarization', category: 'summarize', reason: 'size: 14.9 MiB over the 8 MiB budget (licence Unknown)' },
  { file: 'task045_miscellaneous_sentence_paraphrasing', category: 'rewrite', reason: 'licence: Unknown (also a file with invalid JSON NaN tokens)' },
  { file: 'task132_dais_text_modification', category: 'rewrite', reason: 'licence: Unknown' },
  { file: 'task933_wiki_auto_style_transfer', category: 'rewrite', reason: 'licence: Unknown' },
  { file: 'task179_participant_extraction', category: 'extract', reason: 'licence: Unknown' },
];

/** licences that allow redistribution inside this Apache-2.0 repository. */
const PERMISSIVE_PREFIXES = ['mit', 'cc0', 'cc by 4.0', 'cc by-sa', 'cc by 3.0', 'apache', 'public domain', 'librivox: public domain'];
const RESTRICTIVE_MARKERS = ['nc', 'nd', 'non', 'unknown', 'gpl', '©', 'amazon', 'dedicated license', 'ccg'];

/**
 * Does this `Instance License` value allow redistributing the rows? Normalized, then rejected on any
 * non-commercial / no-derivatives / unknown / bespoke marker before the permissive allowlist.
 */
export function licenseAllowsRedistribution(license) {
  const raw = String(license ?? '').trim().toLowerCase();
  if (!raw) return false;
  for (const marker of RESTRICTIVE_MARKERS) {
    if (marker.length <= 2 ? raw.split(/[^a-z]+/).includes(marker) : raw.includes(marker)) return false;
  }
  return PERMISSIVE_PREFIXES.some((prefix) => raw.startsWith(prefix));
}

/** One-line text: newlines and runs of whitespace collapsed. */
function cleanText(value) {
  return String(value ?? '').replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Cut `text` to at most `limit` characters on a word boundary (dataset rows are never paraphrased). */
function capText(text, limit) {
  const clean = cleanText(text);
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit);
  const space = cut.lastIndexOf(' ');
  return `${(space > limit * 0.6 ? cut.slice(0, space) : cut).trimEnd()} …`;
}

/**
 * The task's own instruction: the first non-empty `Definition` entry. NI writes it as a list (one
 * entry per instruction language) of strings, and a few tasks as `{index: {Definition}}` objects.
 */
export function definitionText(task) {
  const candidates = [];
  const def = task?.Definition;
  if (typeof def === 'string') candidates.push(def);
  if (Array.isArray(def)) {
    for (const entry of def) {
      if (typeof entry === 'string') candidates.push(entry);
      else if (entry && typeof entry === 'object') {
        for (const key of Object.keys(entry)) {
          const inner = entry[key];
          if (typeof inner === 'string') candidates.push(inner);
          else if (inner && typeof inner === 'object' && typeof inner.Definition === 'string') candidates.push(inner.Definition);
        }
      }
    }
  } else if (def && typeof def === 'object') {
    for (const key of Object.keys(def)) if (typeof def[key] === 'string') candidates.push(def[key]);
  }
  for (const candidate of candidates) {
    const text = cleanText(candidate);
    if (text) return text;
  }
  return '';
}

/** The first reference output of an instance (`output` is a list of references in NI). */
export function referenceOutput(instance) {
  const out = instance?.output;
  if (Array.isArray(out)) {
    for (const value of out) {
      const text = cleanText(value);
      if (text) return text;
    }
    return '';
  }
  return cleanText(out);
}

/**
 * Convert one parsed task JSON into `k.request.example` wires (no ids: the shard writer assigns
 * them). Deterministic: the first `sampleLimit` instances in file order that pass the rules.
 */
export function convertTask(task, { category, sampleLimit = SAMPLE_LIMIT, caps = CAPS } = {}) {
  const taskName = String(task?.__file ?? '').replace(/\.json$/, '');
  const instruction = capText(definitionText(task), caps.instruction);
  const report = { task: taskName, category, instruction, instancesTotal: 0, converted: 0, skipped: {} };
  const items = [];
  if (!instruction) {
    report.skipped['no-instruction'] = 1;
    return { items, report };
  }
  const instances = Array.isArray(task?.Instances) ? task.Instances : [];
  report.instancesTotal = instances.length;
  const seen = new Set();
  for (const instance of instances) {
    if (items.length >= sampleLimit) break;
    const input = cleanText(instance?.input);
    const output = referenceOutput(instance);
    if (!input) { report.skipped['empty-input'] = (report.skipped['empty-input'] || 0) + 1; continue; }
    if (!output) { report.skipped['empty-output'] = (report.skipped['empty-output'] || 0) + 1; continue; }
    if (input.length > caps.input) { report.skipped['input-too-long'] = (report.skipped['input-too-long'] || 0) + 1; continue; }
    if (output.length > caps.output) { report.skipped['output-too-long'] = (report.skipped['output-too-long'] || 0) + 1; continue; }
    const pair = `${input}\u0000${output}`;
    if (seen.has(pair)) { report.skipped['duplicate-pair'] = (report.skipped['duplicate-pair'] || 0) + 1; continue; }
    seen.add(pair);
    items.push({
      type: REQUEST_TYPE,
      attrs: {
        task: [writeVal(taskName, 'atom')],
        category: [writeVal(category, 'atom')],
        instruction: [writeVal(instruction, 'string')],
        input: [writeVal(input, 'string')],
        output: [writeVal(output, 'string')],
        'core.source': [writeVal(`natural-instructions ${taskName}`, 'string')],
      },
    });
    report.converted += 1;
  }
  return { items, report };
}

/** Parse the `tasks/README.md` index table into `[{ task, summary, category }]`. */
export function parseTasksIndex(indexText) {
  const rows = [];
  for (const line of String(indexText ?? '').split('\n')) {
    if (!line.startsWith('`task')) continue;
    const cells = line.split('|').map((cell) => cell.trim());
    if (cells.length < 3) continue;
    const task = cells[0].replace(/`/g, '').replace(/\t.*$/, '').trim();
    if (!task.startsWith('task')) continue;
    rows.push({ task, summary: cells[1] ?? '', category: cells[2] ?? '' });
  }
  return rows;
}

/** The request categories a row of the index matches (`[]` = not a request-type task we care about). */
export function matchedRequestCategories(row) {
  const category = String(row?.category ?? '').toLowerCase();
  const text = `${row?.task ?? ''} ${row?.summary ?? ''}`.toLowerCase();
  const matches = [];
  for (const [name, rule] of Object.entries(REQUEST_CATEGORIES)) {
    const byCategory = rule.niCategories.includes(category);
    const byKeyword = rule.keywords.some((keyword) => text.includes(keyword));
    if (byCategory || byKeyword) matches.push(name);
  }
  return matches;
}

/** JSON.parse that tolerates the `NaN` literals a few NI task files contain. */
export function parseTaskJson(text) {
  return JSON.parse(String(text).replace(/\bNaN\b/g, 'null'));
}

async function fetchText(url, { method = 'GET' } = {}) {
  const res = await fetch(url, { method, headers: { 'User-Agent': 'sop-to-action/0.2' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return method === 'HEAD' ? res : await res.text();
}

/** Download `fileName` into the task cache once; `force` re-fetches. Returns { text, bytes, cached }. */
async function downloadTask(fileName, { force = false } = {}) {
  const dest = join(TASK_CACHE_DIR, `${fileName}.json`);
  if (!force && existsSync(dest)) {
    const text = readFileSync(dest, 'utf8');
    return { text, bytes: Buffer.byteLength(text), cached: true };
  }
  const text = await fetchText(TASK_URL(fileName));
  mkdirSync(TASK_CACHE_DIR, { recursive: true });
  writeFileSync(dest, text, 'utf8');
  return { text, bytes: Buffer.byteLength(text), cached: false };
}

/**
 * The header licence cell of a category shard: the NI repository data is Apache-2.0, the instances
 * keep the licence of their original dataset — the per-task mapping is a note of the same shard, so
 * the cell never claims one licence for rows that have several.
 */
function categoryLicense(instanceLicenses) {
  const unique = [...new Set(instanceLicenses)].sort();
  return `Apache-2.0 (NI task definitions) + original dataset licences: ${unique.join(', ')}`;
}

export function parseFetchArgs(argv) {
  const options = {
    limit: SAMPLE_LIMIT,
    maxBytes: MAX_TASK_BYTES,
    allowRestricted: false,
    convert: true,
    force: false,
    list: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--limit') {
      const value = Number(argv[++i]);
      if (!Number.isInteger(value) || value <= 0) throw new Error('--limit needs a positive integer');
      options.limit = value;
    } else if (arg === '--max-bytes') {
      const value = Number(argv[++i]);
      if (!Number.isInteger(value) || value <= 0) throw new Error('--max-bytes needs a positive integer');
      options.maxBytes = value;
    } else if (arg === '--allow-restricted') options.allowRestricted = true;
    else if (arg === '--no-convert') options.convert = false;
    else if (arg === '--force') options.force = true;
    else if (arg === '--list') options.list = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return options;
}

/** Discovery: every index row that matches a request type, annotated with the shortlist decision. */
export async function discoverRequestTasks() {
  const indexText = await fetchText(INDEX_URL);
  const selected = new Map(SELECTED_TASKS.map((entry) => [entry.file, entry]));
  const excluded = new Map(EXCLUDED_TASKS.map((entry) => [entry.file, entry]));
  const rows = [];
  for (const row of parseTasksIndex(indexText)) {
    const categories = matchedRequestCategories(row);
    if (!categories.length) continue;
    const shortlisted = selected.get(row.task);
    const rejected = excluded.get(row.task);
    rows.push({
      task: row.task,
      summary: row.summary,
      niCategory: row.category,
      requestCategories: categories,
      decision: shortlisted ? `selected (${shortlisted.category})` : (rejected ? `excluded: ${rejected.reason}` : 'candidate (not reviewed)'),
    });
  }
  return rows.sort((a, b) => (a.task < b.task ? -1 : 1));
}

export async function runFetchRequestDatasets(options = {}) {
  const {
    limit = SAMPLE_LIMIT,
    maxBytes = MAX_TASK_BYTES,
    allowRestricted = false,
    convert = true,
    force = false,
    list = false,
  } = options;

  const discovery = await discoverRequestTasks();
  if (list) {
    return { discovery, selected: SELECTED_TASKS, excluded: EXCLUDED_TASKS, written: 0 };
  }

  mkdirSync(TASK_CACHE_DIR, { recursive: true });
  const validator = existsSync(REQUESTS_SCHEMA) ? new SchemaValidator([REQUESTS_SCHEMA]) : null;
  const validate = (wires, label) => {
    if (!validator) return;
    const res = validator.validate(wires, { strictUnknownTypes: true });
    if (!res.ok) throw new Error(`Schema violation in ${label}: ${JSON.stringify(res.violations.slice(0, 5))}`);
  };

  const byCategory = new Map();
  const taskReports = [];
  for (const entry of SELECTED_TASKS) {
    const downloaded = await downloadTask(entry.file, { force });
    if (downloaded.bytes > maxBytes) {
      taskReports.push({ file: entry.file, category: entry.category, bytes: downloaded.bytes, skipped: { 'task-file-too-large': 1 } });
      continue;
    }
    const task = parseTaskJson(downloaded.text);
    task.__file = `${entry.file}.json`;
    const licenses = (task['Instance License'] || []).map(String);
    const license = licenses[0] || 'Unknown';
    const report = {
      file: entry.file,
      category: entry.category,
      note: entry.note,
      source_url: TASK_URL(entry.file),
      bytes: downloaded.bytes,
      cached: downloaded.cached,
      niCategory: (task.Categories || [])[0] || '',
      instances_total: (task.Instances || []).length,
      license,
    };
    if (!allowRestricted && !licenseAllowsRedistribution(license)) {
      taskReports.push({ ...report, instances_converted: 0, skipped: { 'licence-not-redistributable': 1 } });
      continue;
    }
    const { items, report: conversion } = convertTask(task, { category: entry.category, sampleLimit: limit });
    report.instruction = conversion.instruction;
    report.instances_converted = conversion.converted;
    report.skipped = conversion.skipped;
    taskReports.push(report);
    if (!byCategory.has(entry.category)) byCategory.set(entry.category, { items: [], licenses: [], tasks: [] });
    const bucket = byCategory.get(entry.category);
    bucket.items.push(...items);
    bucket.licenses.push(license);
    bucket.tasks.push(entry.file);
  }

  const shards = {};
  if (convert) {
    for (const [category, bucket] of byCategory) {
      if (!bucket.items.length) continue;
      const table = {
        segments: [category],
        idPrefix: `k.req.${category}`,
        license: categoryLicense(bucket.licenses),
        cap: Number.POSITIVE_INFINITY,
        notes: [
          `# Rows copied 1:1 from allenai/natural-instructions (${NI_BRANCH}) — these are dataset rows, no model was asked anything.`,
          `# Instance licences (repo README: only the repository data and the task definitions are Apache-2.0): ${bucket.tasks.map((file, index) => `${file}: ${bucket.licenses[index]}`).join('; ')}.`,
          `# Tasks: ${bucket.tasks.join(', ')}.`,
          `# Sampled: at most ${limit} instances per task that pass the length rules (instruction ≤ ${CAPS.instruction}, input ≤ ${CAPS.input}, output ≤ ${CAPS.output} characters); the full task JSONs stay in .cache/datasets/natural-instructions/tasks/ (git-ignored).`,
          '# When a task lists several reference outputs, the first reference is the `output` value. `context` is unused by NI rows: an input that carries its own context stays verbatim in `input`.',
        ],
      };
      const written = writeTableShards({
        dir: REQUESTS_DIR,
        table,
        items: bucket.items,
        shardSize: SHARD_SIZE,
        append: false,
        world: REQUESTS_WORLD,
        validate,
      });
      shards[category] = {
        dir: relative(REPO_ROOT, written.dir),
        files: written.files.map((file) => relative(REPO_ROOT, file)),
        wires: written.written + written.resumed,
        removed: written.removed,
      };
    }
  }

  const manifest = {
    source: 'allenai/natural-instructions',
    branch: NI_BRANCH,
    index_url: INDEX_URL,
    task_url_pattern: `${NI_RAW}/tasks/<file>.json`,
    repo_license: 'Apache-2.0 for the repository data and task definitions; the instances of each task keep the licence of their original dataset ("Instance License" field, see the repo README).',
    selected_tasks: SELECTED_TASKS.map((entry) => entry.file),
    excluded_tasks: EXCLUDED_TASKS,
    max_task_bytes: maxBytes,
    sample_limit: limit,
    caps: CAPS,
    shard_size: SHARD_SIZE,
    tasks: taskReports,
    shards,
    totals: {
      tasks_downloaded: taskReports.filter((r) => r.bytes && !r.skipped?.['task-file-too-large']).length,
      tasks_converted: taskReports.filter((r) => r.instances_converted > 0).length,
      wires_by_category: Object.fromEntries(Object.entries(shards).map(([category, shard]) => [category, shard.wires])),
      wires: Object.values(shards).reduce((sum, shard) => sum + shard.wires, 0),
    },
  };
  writeFileSync(MANIFEST_FILE, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  return manifest;
}

if (process.argv[1] && process.argv[1] === fileURLToPath(import.meta.url)) {
  let options;
  try {
    options = parseFetchArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    console.error('usage: node tools/fetch-request-datasets.mjs [--list] [--limit N] [--max-bytes N] [--allow-restricted] [--no-convert] [--force]');
    process.exit(2);
  }
  if (options.help) {
    console.log('usage: node tools/fetch-request-datasets.mjs [--list] [--limit N] [--max-bytes N] [--allow-restricted] [--no-convert] [--force]');
    console.log('  --list              print the discovery table of allenai/natural-instructions plus the selection; download nothing');
    console.log(`  --limit N           sampled instances per task (default ${SAMPLE_LIMIT})`);
    console.log(`  --max-bytes N       skip a task file larger than N bytes (default ${MAX_TASK_BYTES} = 8 MiB)`);
    console.log('  --allow-restricted  also import tasks whose instance licence forbids redistribution (off by default)');
    console.log('  --no-convert        download and write the manifest only, touch no knowledge shard');
    console.log(`  --force             re-download the cached task files\nlayout: knowledge/knowledge/requests/<category>/NNNN.sop, at most ${SHARD_SIZE} wires per file`);
    process.exit(0);
  }
  runFetchRequestDatasets(options)
    .then((result) => {
      if (options.list) {
        for (const row of result.discovery) console.log(`${row.task}\t${row.niCategory}\t${row.requestCategories.join('/')}\t${row.decision}`);
        return;
      }
      console.log(JSON.stringify({ totals: result.totals, shards: result.shards, tasks: result.tasks.map((t) => ({ file: t.file, category: t.category, license: t.license, instances_converted: t.instances_converted, skipped: t.skipped })) }, null, 2));
    })
    .catch((err) => {
      console.error('Request-dataset fetch failed:', err.message);
      process.exit(1);
    });
}
