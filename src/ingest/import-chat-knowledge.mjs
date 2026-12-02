import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { attrFirst, attrValues, formatWire, parseSop, writeVal } from '../core/sop.mjs';
import { buildShardHeader, describeShardWires } from './skw-header.mjs';
import { lemmatizeNoun, lemmatizeVerb, STOP_WORDS, WH_WORDS } from '../knowledge/lemmatize.mjs';

const PRACTICAL_DIR = fileURLToPath(new URL('../../knowledge/knowledge/practical', import.meta.url));
const CACHE_DATASET_DIR = fileURLToPath(new URL('../../.cache/datasets', import.meta.url));
const PRACTICAL_SCHEMA = fileURLToPath(new URL('../../schemas/w.s2a.practical.schema.sop', import.meta.url));

const DOLLY_URL = 'https://huggingface.co/datasets/databricks/databricks-dolly-15k/resolve/main/databricks-dolly-15k.jsonl';
const TRUTHFUL_URL = 'https://raw.githubusercontent.com/sylinrl/TruthfulQA/main/TruthfulQA.csv';

const EXTRA_STOP = new Set([
  ...STOP_WORDS, ...WH_WORDS,
  'are', 'was', 'were', 'been', 'being', 'have', 'has', 'had', 'does', 'did', 'doing',
  'can', 'could', 'would', 'should', 'will', 'shall', 'may', 'might', 'must',
  'for', 'from', 'with', 'into', 'onto', 'upon', 'about', 'after', 'before', 'between',
  'during', 'under', 'over', 'through', 'than', 'then', 'that', 'this', 'which',
  'give', 'tell', 'explain', 'describe', 'list', 'name', 'provide', 'share', 'write',
  'three', 'five', 'best', 'good', 'ways', 'tips', 'mean', 'called', 'known',
  'you', 'your', 'they', 'their', 'them', 'one', 'two', 'much', 'many', 'most',
]);

export function splitHashBucket(questionText) {
  const hex = createHash('sha256').update(String(questionText).trim().toLowerCase()).digest('hex').slice(0, 8);
  return parseInt(hex, 16) % 10;
}

export function detectQType(q) {
  const low = String(q ?? '').trim().toLowerCase();
  if (/\b(tips|advice|how can i|how to improve|ways to|habits)\b/.test(low)) return 'tips';
  if (low.startsWith('why') || /\bwhy do\b|\bwhy is\b|\bwhy are\b|\bwhy does\b/.test(low)) return 'why';
  if (low.startsWith('how') || /\bhow does\b|\bhow do\b|\bhow to\b/.test(low)) return 'how';
  if (low.startsWith('when') || /\bwhat year\b|\bwhat century\b/.test(low)) return 'when';
  if (low.startsWith('where')) return 'where';
  if (low.startsWith('who')) return 'who';
  if (/\bcompare\b|\bdifference between\b|\bversus\b|\bvs\b/.test(low)) return 'compare';
  if (low.startsWith('what')) return 'what';
  return 'general';
}

export function extractKeywords(text) {
  const words = String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !EXTRA_STOP.has(w));
  const out = new Set();
  for (const w of words) {
    out.add(w);
    const nl = lemmatizeNoun(w);
    if (nl.length >= 3 && !EXTRA_STOP.has(nl)) out.add(nl);
    const vl = lemmatizeVerb(w);
    if (vl.length >= 3 && !EXTRA_STOP.has(vl)) out.add(vl);
  }
  return [...out].slice(0, 12);
}

function cleanText(s) {
  return String(s ?? '')
    .replace(/\s+/g, ' ')
    .trimStart()
    .replace(/^(?:[•*]|-(?!\s+\d)|[1-9]\d?[.)])\s+/, '')
    .trim();
}

// Admission and holdouts keep the historical text normalization so this data
// repair does not shift sequential wire IDs or change the evaluation split.
// The published fields always use cleanText instead.
function corpusSelectionText(s) {
  return String(s ?? '').replace(/\s+/g, ' ').replace(/^[•\-*\d.)]+\s*/, '').trim();
}

function splitSentencesKeepClean(resp, maxLen = 420) {
  const clean = cleanText(resp);
  if (!clean) return { answer: '', detail: '' };
  const sents = clean.split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/).map((x) => x.trim()).filter(Boolean);
  if (!sents.length) return { answer: clean.slice(0, maxLen), detail: '' };
  const first = sents[0];
  let second = sents.slice(1).join(' ').trim();
  if (second.length > 340) {
    second = second.slice(0, 340).replace(/\s+\S*$/, '') + '.';
  }
  return {
    answer: first.length > maxLen ? first.slice(0, maxLen).replace(/\s+\S*$/, '') + '.' : first,
    detail: second && second !== first ? second : '',
  };
}

function parseCsvRows(csvText) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"' && csvText[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && csvText[i + 1] === '\n') i += 1;
      row.push(field);
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function makeQaWire({ topic, category, qtype, keywords, question, answer, detail, myth, source }) {
  const attrs = {
    topic: [writeVal(topic, 'string')],
    category: [writeVal(category, 'atom')],
    qtype: [writeVal(qtype, 'atom')],
    keywords: keywords.map((k) => writeVal(k, null)),
    question: question ? [writeVal(question, 'string')] : undefined,
    answer: [writeVal(answer, 'string')],
    detail: detail ? [writeVal(detail, 'string')] : undefined,
    myth: myth ? [writeVal(myth, 'string')] : undefined,
    'core.source': [writeVal(source, 'string')],
  };
  for (const k of Object.keys(attrs)) {
    if (!attrs[k] || !attrs[k].length) delete attrs[k];
  }
  return { type: 'k.practical.qa', attrs };
}

/**
 * A context-bound QA wire (`k.practical.ctx_qa`): the answer only holds against the `context`
 * passage, which is required — that is what keeps the row out of the context-free QA index.
 */
export function makeCtxQaWire({ topic, category, qtype, keywords, question, context, answer, source }) {
  const attrs = {
    topic: [writeVal(topic, 'string')],
    category: [writeVal(category, 'atom')],
    qtype: [writeVal(qtype, 'atom')],
    keywords: keywords.map((k) => writeVal(k, null)),
    question: question ? [writeVal(question, 'string')] : undefined,
    context: [writeVal(context, 'string')],
    answer: [writeVal(answer, 'string')],
    'core.source': [writeVal(source, 'string')],
  };
  for (const k of Object.keys(attrs)) {
    if (!attrs[k] || !attrs[k].length) delete attrs[k];
  }
  return { type: 'k.practical.ctx_qa', attrs };
}

const EVERYDAY_GUIDES = [
  {
    topic: 'Sleep hygiene and better sleep',
    qtype: 'tips',
    keywords: ['sleep', 'sleeping', 'better', 'insomnia', 'bedtime', 'rest', 'circadian', 'nap', 'tired'],
    question: 'Give me practical tips for sleeping better.',
    answer: 'Keep a consistent sleep and wake schedule every day, get bright morning daylight to anchor your circadian rhythm, and keep your bedroom cool, dark, and quiet.',
    detail: 'Avoid caffeine after early afternoon, dim bright screens 45 minutes before bed, and avoid heavy meals or intense exercise right before sleeping.',
  },
  {
    topic: 'Effective studying and retention',
    qtype: 'tips',
    keywords: ['study', 'studying', 'learn', 'learning', 'memorize', 'exam', 'retention', 'recall'],
    question: 'How can I study more effectively?',
    answer: 'Replace passive re-reading with active recall (testing yourself from memory) and spaced repetition across several days.',
    detail: 'Short focused blocks such as 25-45 minutes followed by brief breaks prevent fatigue, and teaching a concept in plain words quickly exposes gaps.',
  },
  {
    topic: 'Deep focus and concentration',
    qtype: 'tips',
    keywords: ['focus', 'concentrate', 'concentration', 'distraction', 'procrastination', 'productivity', 'deep', 'work'],
    question: 'How can I stay focused while working?',
    answer: 'Work on one clear task at a time, silence notifications by keeping your phone out of reach, and break intimidating work into a concrete 10-minute first step.',
    detail: 'Batching messages and emails into scheduled windows protects longer stretches of uninterrupted attention.',
  },
  {
    topic: 'Managing everyday stress',
    qtype: 'tips',
    keywords: ['stress', 'anxious', 'anxiety', 'calm', 'relax', 'overwhelmed', 'breath', 'breathing'],
    question: 'How can I reduce everyday stress?',
    answer: 'Slow your breathing with longer exhales, take a brisk 15-minute walk outdoors, and write down the next concrete action instead of ruminating on everything at once.',
    detail: 'Regular sleep, movement, and limiting constant news or social feeds measurably lower baseline stress.',
  },
  {
    topic: 'Hydration and drinking water',
    qtype: 'tips',
    keywords: ['water', 'hydrate', 'hydration', 'dehydration', 'drink', 'thirst'],
    question: 'How much water do people need daily?',
    answer: 'Most adults stay well hydrated by drinking fluids steadily through the day when thirsty, with total daily water needs typically around 2 to 3.5 liters including food moisture.',
    detail: 'Urine color is a simple practical cue: pale straw color usually signals good hydration, while heat or exercise increases fluid needs.',
  },
  {
    topic: 'Software debugging workflow',
    qtype: 'tips',
    keywords: ['debug', 'debugging', 'bug', 'error', 'fix', 'code', 'software', 'troubleshoot'],
    question: 'What is a good strategy for debugging code?',
    answer: 'Reproduce the failure reliably with the smallest possible input, read the full error message carefully, and form a single falsifiable hypothesis before editing code.',
    detail: 'Binary search through recent changes or logs quickly isolates where actual state first diverges from expected state.',
  },
  {
    topic: 'Refrigerator cooling mechanism',
    qtype: 'how',
    keywords: ['refrigerator', 'fridge', 'cool', 'cooling', 'work', 'works', 'compressor', 'evaporator'],
    question: 'How does a refrigerator work?',
    answer: 'A refrigerator cools its interior by circulating a liquid refrigerant through a closed vapor-compression loop that absorbs heat inside and releases it into the room outside.',
    detail: 'Inside the evaporator coils, low-pressure liquid refrigerant evaporates into gas, drawing heat out of stored food; the compressor then pressurizes the gas and the condenser coils on the back/bottom dump that heat into the kitchen air.',
  },
  {
    topic: 'Heat pump operating principle',
    qtype: 'how',
    keywords: ['heat', 'pump', 'heating', 'cooling', 'thermodynamics', 'work', 'works'],
    question: 'How does a heat pump work?',
    answer: 'A heat pump moves thermal energy from a colder space to a warmer space using mechanical compression of a refrigerant rather than generating heat by burning fuel.',
    detail: 'Because it transfers existing heat instead of creating it from scratch, a heat pump can deliver 2 to 4 units of heat energy per unit of electrical energy consumed.',
  },
  {
    topic: 'Microwave oven heating mechanism',
    qtype: 'how',
    keywords: ['microwave', 'oven', 'food', 'heat', 'warm', 'work', 'works'],
    question: 'How does a microwave oven heat food?',
    answer: 'A microwave oven uses a magnetron to emit 2.45 GHz electromagnetic waves that rapidly flip polar molecules like water back and forth, turning electromagnetic energy into heat via molecular friction.',
    detail: 'Foods high in water heat faster than dry ceramics or glass, which is why watery parts can become scalding while the plate stays cooler.',
  },
  {
    topic: 'Airplane lift and flight',
    qtype: 'how',
    keywords: ['airplane', 'plane', 'aircraft', 'fly', 'flight', 'wing', 'wings', 'lift', 'work'],
    question: 'How do airplanes stay in the air?',
    answer: 'Airplanes generate lift by shaping and angling their wings so moving air is deflected downward, creating higher pressure below the wing and lower pressure above it.',
    detail: 'Forward thrust from engines keeps air flowing rapidly over the wings, balancing weight with lift and drag with thrust.',
  },
  {
    topic: 'Noise-canceling headphones mechanism',
    qtype: 'how',
    keywords: ['noise', 'canceling', 'cancelling', 'headphones', 'sound', 'work', 'works'],
    question: 'How do noise-canceling headphones work?',
    answer: 'Active noise-canceling headphones use tiny microphones to sample ambient sound and generate an inverted "anti-noise" sound wave whose peaks align with the noise troughs.',
    detail: 'When the two opposite waves meet at your ear, destructive interference cancels steady low-frequency hums such as airplane engines or air conditioning.',
  },
  {
    topic: 'GPS satellite positioning',
    qtype: 'how',
    keywords: ['gps', 'satellite', 'location', 'navigation', 'position', 'work', 'works'],
    question: 'How does GPS find your location?',
    answer: 'A GPS receiver measures the exact nanosecond arrival time of radio signals broadcast by at least four satellites and uses trilateration to compute latitude, longitude, altitude, and time.',
    detail: 'Because satellite clocks run slightly differently in weaker gravity and high orbital speed, GPS systems must continuously apply Einstein’s relativity corrections to stay accurate.',
  },
  {
    topic: 'Breathing and oxygen exchange',
    qtype: 'how',
    keywords: ['breathe', 'breathing', 'lungs', 'oxygen', 'carbon', 'dioxide', 'work', 'works'],
    question: 'How do human lungs work?',
    answer: 'When your diaphragm contracts downward, air rushes into millions of tiny alveoli in the lungs where oxygen diffuses into red blood cells and carbon dioxide diffuses out to be exhaled.',
    detail: 'Hemoglobin proteins inside red blood cells then carry that oxygen through the bloodstream to fuel cellular respiration across tissues.',
  },
  {
    topic: 'Why the sky appears blue',
    qtype: 'why',
    keywords: ['sky', 'blue', 'sunlight', 'atmosphere', 'scattering', 'color', 'colour'],
    question: 'Why is the sky blue?',
    answer: 'The sky looks blue because nitrogen and oxygen molecules in Earth’s atmosphere scatter shorter-wavelength blue sunlight far more strongly in all directions than longer-wavelength red light (Rayleigh scattering).',
    detail: 'At sunset, sunlight travels through a thicker slice of atmosphere, scattering most blue light away before it reaches you and leaving reds and oranges.',
  },
  {
    topic: 'Brewing balanced filter coffee',
    qtype: 'tips',
    keywords: ['coffee', 'brew', 'brewing', 'pour', 'espresso', 'grind', 'water', 'taste'],
    question: 'How do I brew a better cup of coffee?',
    answer: 'Use freshly ground beans weighed around 1 gram of coffee per 15–17 grams of clean hot water (90–96°C) and adjust grind size to balance sweetness and bitterness.',
    detail: 'If coffee tastes sour and thin, grind slightly finer; if it tastes harsh and bitter, grind slightly coarser or shorten brew time.',
  },
  {
    topic: 'Clear technical writing',
    qtype: 'tips',
    keywords: ['write', 'writing', 'clearly', 'essay', 'email', 'clear', 'communication'],
    question: 'How can I write more clearly?',
    answer: 'Lead with your main conclusion first, prefer short active-voice sentences with concrete verbs, and cut redundant filler qualifiers.',
    detail: 'Reading a draft aloud once catches clunky phrasing and run-on sentences faster than silent skimming.',
  },
  {
    topic: 'Beginner strength and cardio fitness',
    qtype: 'tips',
    keywords: ['exercise', 'fitness', 'workout', 'health', 'healthy', 'cardio', 'strength', 'habit'],
    question: 'What are good exercise tips for beginners?',
    answer: 'Start with sustainable, repeatable sessions such as brisk walking plus two short full-body strength workouts per week, increasing intensity gradually by no more than about 10% per week.',
    detail: 'Consistency over months matters far more than exhausting individual workouts that lead to soreness or burnout.',
  },
  {
    topic: 'Camels surviving without water',
    qtype: 'why',
    keywords: ['camel', 'camels', 'water', 'survive', 'desert', 'hump', 'humps'],
    question: 'Why can camels survive so long without water?',
    answer: 'Camels survive weeks without drinking because their bodies minimize water loss through concentrated urine, dry droppings, oval red blood cells that resist osmotic rupture, and wide daily body-temperature swings that reduce sweating.',
    detail: 'Their humps store dense energy-rich fat rather than liquid water, letting them travel long distances when food is scarce too.',
  },
];

async function ensureDownloaded(url, destPath) {
  if (existsSync(destPath)) return;
  console.log(`Downloading ${url} -> ${destPath}...`);
  const res = await fetch(url, {
    headers: { 'User-Agent': 'sop-to-action/0.2' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  const text = await res.text();
  writeFileSync(destPath, text, 'utf8');
}

/**
 * Dolly categories whose rows carry a reference passage: they become `k.practical.ctx_qa` wires
 * (`context` required) instead of `k.practical.qa` ones, so a context-bound answer never reaches the
 * context-free practical QA retrieval index.
 */
export const DOLLY_CONTEXT_CATEGORIES = ['closed_qa', 'summarization', 'information_extraction'];
/** Dolly categories imported as context-free `k.practical.qa` wires — a row with a context is skipped. */
export const DOLLY_PLAIN_CATEGORIES = ['open_qa', 'general_qa'];
/** Shortest reference passage worth importing: below this the context adds nothing to the row. */
const MIN_CONTEXT_LENGTH = 40;

/** Why a Dolly row is not imported (`null` = it is): the reason is part of the import report. */
export function dollyRejectReason(row) {
  if (!row) return 'category-not-imported';
  const contextual = DOLLY_CONTEXT_CATEGORIES.includes(row.category);
  if (!contextual && !DOLLY_PLAIN_CATEGORIES.includes(row.category)) return 'category-not-imported';
  const context = corpusSelectionText(row.context);
  if (contextual && context.length < MIN_CONTEXT_LENGTH) return 'empty-context';
  if (!contextual && context.length > 0) return 'has-context';
  const q = corpusSelectionText(row.instruction);
  const a = corpusSelectionText(row.response);
  if (q.length < 12 || q.length > 160) return 'question-length';
  if (a.length < 28 || a.length > 700) return 'answer-length';
  if (/\b(I cannot|as an AI|I am not sure|depends on your preference|subjective)\b/i.test(a)) return 'non-answer';
  if (/```|http:\/\/|https:\/\//i.test(a)) return 'code-or-url';
  if (extractKeywords(q).length < 2) return 'too-few-keywords';
  return null;
}

/** Count one skip reason of an import report. */
function bump(counters, reason) {
  counters[reason] = (counters[reason] || 0) + 1;
}

/** Folder/wire-id slug of a dataset category: `Myths and Fairytales` -> `myths-and-fairytales`. */
export function categorySlug(category) {
  return String(category ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'general';
}

/**
 * Shard writer shared by every table of this importer (and by the tests' fixtures), so the scale
 * path works for any importer table, not only for the dataset names below.
 *
 * A table is one of two layouts:
 * - **flat** (`baseName`): one small hand-written shard at the domain root, `<baseName>.sop`.
 * - **nested** (`segments`): a shard folder per source/category, `<domain>/<source>/<category>/`
 *   holding `0001.sop`, `0002.sop`, … — big datasets grow in folders of small files instead of
 *   growing into one very large file.
 *
 * - `--shard-size N` (default 900) caps the wires of one shard file; past that the table continues
 *   in the next numbered file. The sequence of the wire id keeps counting across shards, so ids
 *   stay unique and stable per table: `k.prac.dolly_oq_1` … `k.prac.dolly_oq_2249`.
 * - `--append` resumes from what is already on disk: the wires of the existing shards are counted
 *   and matched against `items` by `wireIdentity` (question+answer, or topic+answer), so an item
 *   already written is not written twice and an item whose position shifted — because a skip rule
 *   or the upstream data changed — is still written exactly once. The last shard is filled before
 *   new ones are opened. Every file is rewritten from its parsed wires, so a re-run is
 *   byte-identical. `--append` only ever adds: run without it to make the tree match `items`.
 * - Headers are SKW-style (`src/ingest/skw-header.mjs`) and are rebuilt from the wires they hold.
 */
export const PRACTICAL_WORLD = 'k.practical';
export const DEFAULT_SHARD_SIZE = 900;
export const SHARD_FILE_PATTERN = /^(\d{4})\.sop$/;

/** A dataset table: rows adapted from one source, one shard folder per category. */
function datasetTable({ segments, idPrefix, license, notes }) {
  return { segments, idPrefix, license, cap: Number.POSITIVE_INFINITY, notes };
}

const DOLLY_LICENSE = 'CC-BY-SA-3.0';
const DOLLY_NOTE = '# Adapted from Databricks Dolly-15k by Databricks, Inc. (https://huggingface.co/datasets/databricks/databricks-dolly-15k), CC-BY-SA-3.0 (https://creativecommons.org/licenses/by-sa/3.0/); rows selected, text normalized, some responses split or shortened.';
const DOLLY_HELDOUT_NOTE = 'Questions whose sha256 hash bucket is 0 are held out (never written here): they stay on disk only, reserved as the unseen eval split.';
const DOLLY_CONTEXT_NOTE = 'Context-bound rows (k.practical.ctx_qa): `context` is the normalized Dolly reference passage and `answer` is the row response for that passage; these rows are never served to a question asked without its context.';
const TRUTHFUL_NOTE = '# Adapted from TruthfulQA (https://github.com/sylinrl/TruthfulQA), Apache-2.0; rows selected and text normalized, including final punctuation on the best answer.';

const TABLES = {
  guides: {
    baseName: 'everyday-guides',
    idPrefix: 'k.prac.guide',
    license: 'Apache-2.0',
    cap: Number.POSITIVE_INFINITY,
    notes: [
      '# Everyday practical guides, how-to mechanisms & actionable advice (SOP Lang v1.1)',
      'Hand-written in this repository (curated guides); no dataset, no language model.',
    ],
  },
  dollyOpenQa: datasetTable({
    license: DOLLY_LICENSE,
    segments: ['dolly', 'open-qa'],
    idPrefix: 'k.prac.dolly_oq',
    notes: [`${DOLLY_NOTE} Category open_qa.`, DOLLY_HELDOUT_NOTE],
  }),
  dollyGeneral: datasetTable({
    license: DOLLY_LICENSE,
    segments: ['dolly', 'general-howto'],
    idPrefix: 'k.prac.dolly_gh',
    notes: [`${DOLLY_NOTE} Category general_qa.`, DOLLY_HELDOUT_NOTE],
  }),
  dollyClosedQa: datasetTable({
    license: DOLLY_LICENSE,
    segments: ['dolly', 'closed-qa'],
    idPrefix: 'k.prac.dolly_cq',
    notes: [`${DOLLY_NOTE} Category closed_qa.`, DOLLY_CONTEXT_NOTE, DOLLY_HELDOUT_NOTE],
  }),
  dollySummarization: datasetTable({
    license: DOLLY_LICENSE,
    segments: ['dolly', 'summarization'],
    idPrefix: 'k.prac.dolly_sm',
    notes: [`${DOLLY_NOTE} Category summarization.`, DOLLY_CONTEXT_NOTE, DOLLY_HELDOUT_NOTE],
  }),
  dollyInformationExtraction: datasetTable({
    license: DOLLY_LICENSE,
    segments: ['dolly', 'information-extraction'],
    idPrefix: 'k.prac.dolly_ie',
    notes: [`${DOLLY_NOTE} Category information_extraction.`, DOLLY_CONTEXT_NOTE, DOLLY_HELDOUT_NOTE],
  }),
};

/** The table of one TruthfulQA category (`<category>` folder under `truthful/`). */
export function truthfulTable(categorySlug) {
  return datasetTable({
    license: 'Apache-2.0',
    segments: ['truthful', categorySlug],
    idPrefix: `k.prac.truth_${categorySlug}`,
    notes: [`${TRUTHFUL_NOTE} Category ${categorySlug}.`],
  });
}

export const CHAT_TABLES = TABLES;
const SCRIPT_LABEL = 'import-chat-knowledge (src/ingest/import-chat-knowledge.mjs)';

/** The folder holding the shards of `table` (the domain root itself for a flat table). */
export function shardDir(dir, table) {
  return table.segments?.length ? join(dir, ...table.segments) : dir;
}

/** The file name of shard `shardNo`: `0001.sop` inside a shard folder, `<baseName>.sop` when flat. */
export function shardFileName(table, shardNo) {
  if (table.segments?.length) return `${String(shardNo).padStart(4, '0')}.sop`;
  return shardNo === 1 ? `${table.baseName}.sop` : `${table.baseName}-${shardNo}.sop`;
}

/** The shard label a header shows: `dolly/open-qa/0001`, or `everyday-guides` when flat. */
function shardLabel(table, shardNo) {
  return [...(table.segments || []), shardFileName(table, shardNo).replace(/\.sop$/, '')].join('/');
}

/**
 * The value that identifies one item/wire of a table across runs: its question (or, when a table
 * has no question slot, its topic) together with its answer. `null` when an item carries neither,
 * and is therefore only ever appended.
 */
export function wireIdentity(wire) {
  const answer = attrFirst(wire, 'answer', '');
  const question = attrFirst(wire, 'question');
  if (question) return `q:${question}\u0000a:${answer}`;
  const topic = attrFirst(wire, 'topic');
  return topic ? `t:${topic}\u0000a:${answer}` : null;
}

function lastSequence(wires) {
  let max = 0;
  for (const wire of wires) {
    const match = /_(\d+)$/.exec(wire.id);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return max;
}

/** The shard numbers of `table` already on disk, ascending (flat tables stop at the first gap). */
export function shardNumbers(dir, table) {
  const target = shardDir(dir, table);
  if (!existsSync(target)) return [];
  if (table.segments?.length) {
    return readdirSync(target)
      .map((name) => SHARD_FILE_PATTERN.exec(name))
      .filter(Boolean)
      .map((match) => Number(match[1]))
      .sort((a, b) => a - b);
  }
  const numbers = [];
  for (let shardNo = 1; existsSync(join(target, shardFileName(table, shardNo))); shardNo += 1) numbers.push(shardNo);
  return numbers;
}

/** The shards of a table already on disk, in order. */
export function readTableShards(dir, table) {
  const target = shardDir(dir, table);
  return shardNumbers(dir, table).map((shardNo) => {
    const file = join(target, shardFileName(table, shardNo));
    const text = readFileSync(file, 'utf8');
    return { file, shardNo, text, wires: parseSop(text) };
  });
}

function renderShard({ table, world, shardNo, wires }) {
  const sources = [...new Set(wires.flatMap((wire) => attrValues(wire, 'core.source')))];
  const header = buildShardHeader({
    world,
    shard: shardLabel(table, shardNo),
    description: describeShardWires(wires),
    sources,
    license: table.license,
    script: SCRIPT_LABEL,
    named: wires.some((wire) => (wire.attrs?.named || []).length) ? 'model' : 'none',
    namedNote: table.segments ? 'dataset text adapted by script' : undefined,
    notes: table.notes || [],
  });
  return `${header}\n${wires.map(formatWire).join('\n')}\n`;
}

/**
 * Write `items` (wires without ids) into the table's shard files, assigning ids across the shards.
 * Shard files left over from an earlier, longer run are removed, so the tree always matches the
 * items. Returns { dir, files, shards: [{ shardNo, wires }], resumed, written, deduped }.
 */
export function writeTableShards({
  dir,
  table,
  items = [],
  shardSize = DEFAULT_SHARD_SIZE,
  append = false,
  world = PRACTICAL_WORLD,
  validate = null,
}) {
  const size = Math.max(1, Number(shardSize) || DEFAULT_SHARD_SIZE);
  const target = shardDir(dir, table);
  mkdirSync(target, { recursive: true });
  const existing = append ? readTableShards(dir, table) : [];
  const resumed = existing.reduce((n, shard) => n + shard.wires.length, 0);
  const onDisk = new Map();
  for (const shard of existing) {
    for (const wire of shard.wires) {
      const identity = wireIdentity(wire);
      if (identity) onDisk.set(identity, (onDisk.get(identity) || 0) + 1);
    }
  }
  const fresh = [];
  for (const item of items) {
    const identity = wireIdentity(item);
    const already = identity ? onDisk.get(identity) || 0 : 0;
    if (already) {
      onDisk.set(identity, already - 1);
      continue;
    }
    fresh.push(item);
  }
  const chunks = existing.map((shard) => ({ shardNo: shard.shardNo, wires: [...shard.wires] }));
  const result = { dir: target, files: existing.map((shard) => shard.file), shards: chunks, resumed, written: 0, deduped: items.length - fresh.length };
  if (!fresh.length) return result;

  let cursor = 0;
  let seq = lastSequence(chunks.flatMap((chunk) => chunk.wires));
  while (cursor < fresh.length) {
    const current = chunks[chunks.length - 1];
    const room = current ? size - current.wires.length : 0;
    if (current && room > 0) {
      for (const item of fresh.slice(cursor, cursor + room)) {
        seq += 1;
        current.wires.push({ id: `${table.idPrefix}_${seq}`, type: item.type, attrs: item.attrs });
      }
      cursor += Math.min(room, fresh.length - cursor);
      continue;
    }
    chunks.push({ shardNo: current ? current.shardNo + 1 : 1, wires: [] });
  }

  if (validate) {
    for (const chunk of chunks) {
      validate(chunk.wires, shardLabel(table, chunk.shardNo));
    }
  }
  for (const chunk of chunks) {
    writeFileSync(join(target, shardFileName(table, chunk.shardNo)), renderShard({ table, world, shardNo: chunk.shardNo, wires: chunk.wires }), 'utf8');
  }
  const lastShardNo = chunks[chunks.length - 1].shardNo;
  const stale = shardNumbers(dir, table).filter((shardNo) => shardNo > lastShardNo);
  for (const shardNo of stale) unlinkSync(join(target, shardFileName(table, shardNo)));
  return {
    ...result,
    files: chunks.map((chunk) => join(target, shardFileName(table, chunk.shardNo))),
    shards: chunks,
    written: fresh.length,
    removed: stale.length,
  };
}

export function parseChatImportArgs(argv) {
  const options = { limit: null, shardSize: DEFAULT_SHARD_SIZE, append: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--limit') {
      const value = Number(argv[++i]);
      if (!Number.isInteger(value) || value <= 0) throw new Error('--limit needs a positive integer');
      options.limit = value;
    } else if (arg === '--shard-size') {
      const value = Number(argv[++i]);
      if (!Number.isInteger(value) || value <= 0) throw new Error('--shard-size needs a positive integer');
      options.shardSize = value;
    } else if (arg === '--append') {
      options.append = true;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return options;
}

export async function runChatKnowledgeImport({
  limit = null,
  shardSize = DEFAULT_SHARD_SIZE,
  append = false,
  practicalDir = PRACTICAL_DIR,
  datasetDir = CACHE_DATASET_DIR,
} = {}) {
  mkdirSync(practicalDir, { recursive: true });
  mkdirSync(datasetDir, { recursive: true });

  const dollyPath = join(datasetDir, 'databricks-dolly-15k.jsonl');
  const truthfulPath = join(datasetDir, 'TruthfulQA.csv');
  await ensureDownloaded(DOLLY_URL, dollyPath);
  await ensureDownloaded(TRUTHFUL_URL, truthfulPath);

  const validator = existsSync(PRACTICAL_SCHEMA) ? new SchemaValidator([PRACTICAL_SCHEMA]) : null;
  const validateBatch = (wires, label) => {
    if (!validator) return;
    const res = validator.validate(wires, { strictUnknownTypes: true });
    if (!res.ok) throw new Error(`Schema violation in ${label}: ${JSON.stringify(res.violations.slice(0, 5))}`);
  };

  // `--limit` raises (or lowers) the cap of every table; each table keeps its own default.
  const cap = (table) => (limit === null ? table.cap : limit);
  const write = (table, items) =>
    writeTableShards({ dir: practicalDir, table, items: items.slice(0, cap(table)), shardSize, append, validate: validateBatch });

  // 1. Curated everyday how-to / tips / mechanism guides
  const guideWires = EVERYDAY_GUIDES.map((g) =>
    makeQaWire({
      topic: g.topic,
      category: 'howto',
      qtype: g.qtype,
      keywords: g.keywords,
      question: g.question,
      answer: g.answer,
      detail: g.detail,
      source: 's2a-everyday-guides',
    }),
  );
  const guides = write(TABLES.guides, guideWires);

  // 2. Databricks Dolly-15k: every importable row, in knowledge/knowledge/practical/dolly/<category>/
  //    Context-free categories become k.practical.qa; the three context categories become the
  //    context-bound k.practical.ctx_qa, with the reference passage kept verbatim in `context`.
  const dollyTables = {
    open_qa: TABLES.dollyOpenQa,
    general_qa: TABLES.dollyGeneral,
    closed_qa: TABLES.dollyClosedQa,
    summarization: TABLES.dollySummarization,
    information_extraction: TABLES.dollyInformationExtraction,
  };
  const dollyLines = readFileSync(dollyPath, 'utf8').split('\n').filter(Boolean);
  const dollyItems = new Map();
  const dollyReport = new Map();
  for (const [category, table] of Object.entries(dollyTables)) {
    dollyItems.set(category, []);
    dollyReport.set(category, { table, rows: 0, imported: 0, skipped: {} });
  }
  const heldOut = [];
  // Rows of categories this importer does not write, tallied per category: a skip is reported, never silent.
  const unhandled = new Map();

  for (const line of dollyLines) {
    let row;
    try { row = JSON.parse(line); } catch { continue; }
    const report = dollyReport.get(row?.category);
    if (!report) {
      const category = row?.category ?? 'none';
      unhandled.set(category, (unhandled.get(category) || 0) + 1);
      continue;
    }
    report.rows += 1;

    const reason = dollyRejectReason(row);
    if (reason) {
      bump(report.skipped, reason);
      continue;
    }
    const q = cleanText(row.instruction);
    const contextual = DOLLY_CONTEXT_CATEGORIES.includes(row.category);
    const { answer, detail } = splitSentencesKeepClean(row.response);
    if (!answer) {
      bump(report.skipped, 'empty-answer');
      continue;
    }
    if (splitHashBucket(corpusSelectionText(row.instruction)) === 0) {
      bump(report.skipped, 'held-out-eval-split');
      heldOut.push({ source: 'dolly-15k', category: row.category, question: q, expected: answer });
      continue;
    }

    const items = dollyItems.get(row.category);
    if (items.length >= cap(report.table)) {
      bump(report.skipped, 'cap-reached');
      continue;
    }
    if (contextual) {
      // A summary or an extraction answer is the whole response, not only its first sentence
      // (which is what splitSentencesKeepClean keeps for the context-free cards).
      items.push(makeCtxQaWire({
        topic: q.replace(/[?!.]+$/, '').slice(0, 80),
        category: row.category,
        qtype: detectQType(q),
        keywords: extractKeywords(q),
        question: q,
        context: cleanText(row.context),
        answer: cleanText(row.response),
        source: `databricks-dolly-15k/${row.category}`,
      }));
      report.imported += 1;
      continue;
    }
    items.push(makeQaWire({
      topic: q.replace(/[?!.]+$/, '').slice(0, 80),
      category: row.category,
      qtype: detectQType(q),
      keywords: extractKeywords(q),
      question: q,
      answer,
      detail,
      source: `databricks-dolly-15k/${row.category}`,
    }));
    report.imported += 1;
  }

  const dollyWrites = {};
  for (const [category, table] of Object.entries(dollyTables)) {
    dollyWrites[category] = write(table, dollyItems.get(category));
  }

  // 3. TruthfulQA: every importable row, in knowledge/knowledge/practical/truthful/<category>/
  const csvRows = parseCsvRows(readFileSync(truthfulPath, 'utf8')).slice(1);
  const truthfulGroups = new Map();
  const truthfulReport = { rows: 0, imported: 0, skipped: {}, categories: 0 };

  for (const r of csvRows) {
    const [, category, rawQ, bestAns, bestWrong] = r;
    const q = cleanText(rawQ);
    const a = cleanText(bestAns);
    const wrong = cleanText(bestWrong);
    truthfulReport.rows += 1;

    if (!corpusSelectionText(rawQ) || corpusSelectionText(bestAns).length < 15) {
      bump(truthfulReport.skipped, 'empty-or-short-answer');
      continue;
    }
    const kws = extractKeywords(q);
    if (extractKeywords(corpusSelectionText(rawQ)).length < 2) {
      bump(truthfulReport.skipped, 'too-few-keywords');
      continue;
    }

    const slug = categorySlug(category || 'general');
    if (!truthfulGroups.has(slug)) {
      truthfulGroups.set(slug, { category: category || 'General', table: truthfulTable(slug), items: [] });
    }
    const group = truthfulGroups.get(slug);
    if (group.items.length >= cap(group.table)) {
      bump(truthfulReport.skipped, 'cap-reached');
      continue;
    }
    group.items.push(makeQaWire({
      topic: `${q.replace(/[?!.]+$/, '').slice(0, 72)} (${category || 'Fact'})`,
      category: 'truthful',
      qtype: detectQType(q),
      keywords: kws,
      question: q,
      answer: a.endsWith('.') ? a : `${a}.`,
      myth: wrong && wrong !== a && wrong !== 'I have no comment' ? wrong : '',
      source: `TruthfulQA/${category || 'General'}`,
    }));
    truthfulReport.imported += 1;
  }

  const truthfulWrites = [];
  for (const slug of [...truthfulGroups.keys()].sort()) {
    const group = truthfulGroups.get(slug);
    const written = write(group.table, group.items);
    truthfulWrites.push({
      category: group.category,
      slugs: `truthful/${slug}/*.sop`,
      wires: written.written + written.resumed,
      files: written.files.length,
    });
  }
  truthfulReport.categories = truthfulWrites.length;

  const summarize = (report, written) => ({
    rows: report.rows,
    imported: report.imported,
    wires: written.written + written.resumed,
    files: written.files.length,
    dir: relative(practicalDir, written.dir) || '.',
    appended: written.written,
    deduped: written.deduped,
    skipped: report.skipped,
  });

  console.log(JSON.stringify({
    guides: { wires: guides.written + guides.resumed, files: guides.files.length },
    dolly: Object.fromEntries(Object.entries(dollyWrites).map(([category, written]) => [category, summarize(dollyReport.get(category), written)])),
    dollyUnhandled: Object.fromEntries([...unhandled.entries()].sort()),
    truthful: {
      rows: truthfulReport.rows,
      imported: truthfulReport.imported,
      wires: truthfulReport.imported,
      files: truthfulWrites.reduce((n, entry) => n + entry.files, 0),
      categories: truthfulReport.categories,
      skipped: truthfulReport.skipped,
      shards: truthfulWrites,
    },
    written: guides.written + guides.resumed + Object.values(dollyWrites).reduce((n, w) => n + w.written, 0) + truthfulReport.imported,
    heldOutReserved: heldOut.length,
    limit: limit === null ? 'table defaults' : limit,
    shardSize,
    append,
  }, null, 2));
}

if (process.argv[1] && process.argv[1] === fileURLToPath(import.meta.url)) {
  let options;
  try {
    options = parseChatImportArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    console.error('usage: node src/ingest/import-chat-knowledge.mjs [--limit N] [--shard-size N] [--append]');
    process.exit(2);
  }
  if (options.help) {
    console.log('usage: node src/ingest/import-chat-knowledge.mjs [--limit N] [--shard-size N] [--append]');
    console.log('  --limit N        cap the wires of every table/category (default: no cap — the whole dataset)');
    console.log(`  --shard-size N   wires per shard file; past N the table continues in the next numbered file (default ${DEFAULT_SHARD_SIZE})`);
    console.log('  --append         resume: append only the items not already on disk (matched by question+answer) instead of rewriting the files');
    console.log('layout: knowledge/knowledge/practical/<source>/<category>/0001.sop for dataset rows, everyday-guides.sop for curated guides');
    process.exit(0);
  }
  runChatKnowledgeImport(options).catch((err) => {
    console.error('Chat knowledge import failed:', err);
    process.exit(1);
  });
}
