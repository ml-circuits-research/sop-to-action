import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { attrValues, formatWire, parseSop, writeVal } from '../core/sop.mjs';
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
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[•\-*\d.)]+\s*/, '')
    .trim();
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
  mkdirSync(CACHE_DATASET_DIR, { recursive: true });
  writeFileSync(destPath, text, 'utf8');
}

function isGoodDollyItem(row) {
  if (!row || (row.category !== 'open_qa' && row.category !== 'general_qa')) return false;
  if (row.context && row.context.trim().length > 0) return false;
  const q = cleanText(row.instruction);
  const a = cleanText(row.response);
  if (q.length < 12 || q.length > 160) return false;
  if (a.length < 28 || a.length > 700) return false;
  if (/\b(I cannot|as an AI|I am not sure|depends on your preference|subjective)\b/i.test(a)) return false;
  if (/```|http:\/\/|https:\/\//i.test(a)) return false;
  if (extractKeywords(q).length < 2) return false;
  return true;
}

/**
 * Shard writer shared by every table of this importer (and by the tests' fixtures), so the scale
 * path works for any importer table, not only for the dataset names below.
 *
 * - `--shard-size N` (default 5000) caps the wires of one shard file: past that, the table
 *   continues in `<baseName>-2.sop`, `-3.sop`, … The id carries the shard, so ids stay unique
 *   across files: `k.prac.dopen_1` … in the first shard, `k.prac.dopen2_1` … in the second.
 * - `--append` resumes from the last wire id already on disk: the wires of the existing shards are
 *   counted, that many accepted items are skipped, and the last shard is filled before new ones
 *   are opened. Every file is rewritten from its parsed wires, so a re-run is byte-identical.
 * - Headers are SKW-style (`src/ingest/skw-header.mjs`) and are rebuilt from the wires they hold.
 */
export const PRACTICAL_WORLD = 'k.practical';
export const DEFAULT_SHARD_SIZE = 5000;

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
  dollyOpenQa: {
    baseName: 'dolly-open-qa',
    idPrefix: 'k.prac.dopen',
    license: 'CC-BY-SA-3.0',
    cap: 950,
    notes: ['# Real human open QA compiled from databricks-dolly-15k (90% train split, CC-BY-SA-3.0)'],
  },
  dollyGeneral: {
    baseName: 'dolly-general-howto',
    idPrefix: 'k.prac.dgen',
    license: 'CC-BY-SA-3.0',
    cap: 950,
    notes: ['# Real human general QA & practical chat compiled from databricks-dolly-15k (90% split, CC-BY-SA-3.0)'],
  },
  truthful: {
    baseName: 'truthful-qa',
    idPrefix: 'k.prac.truth',
    license: 'Apache-2.0',
    cap: Number.POSITIVE_INFINITY,
    notes: ['# Myth-busting & high-precision QA compiled from TruthfulQA (90% split, Apache-2.0)'],
  },
};

export const CHAT_TABLES = TABLES;
const SCRIPT_LABEL = 'import-chat-knowledge (src/ingest/import-chat-knowledge.mjs)';

/** The file of shard `shardNo` of a table: `base.sop`, `base-2.sop`, … */
export function shardFileName(baseName, shardNo) {
  return shardNo === 1 ? `${baseName}.sop` : `${baseName}-${shardNo}.sop`;
}

/** The wire id of sequence `seq` in shard `shardNo`: the shard number is part of the prefix. */
export function shardWireId(idPrefix, shardNo, seq) {
  return `${idPrefix}${shardNo > 1 ? shardNo : ''}_${seq}`;
}

function lastSequence(wires) {
  let max = 0;
  for (const wire of wires) {
    const match = /_(\d+)$/.exec(wire.id);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return max;
}

/** The shards of a table already on disk, in order (stops at the first missing number). */
export function readTableShards(dir, baseName) {
  const shards = [];
  for (let shardNo = 1; ; shardNo += 1) {
    const file = join(dir, shardFileName(baseName, shardNo));
    if (!existsSync(file)) break;
    const text = readFileSync(file, 'utf8');
    shards.push({ file, shardNo, text, wires: parseSop(text) });
  }
  return shards;
}

function renderShard({ table, world, shardNo, wires }) {
  const sources = [...new Set(wires.flatMap((wire) => attrValues(wire, 'core.source')))];
  const header = buildShardHeader({
    world,
    shard: shardFileName(table.baseName, shardNo).replace(/\.sop$/, ''),
    description: describeShardWires(wires),
    sources,
    license: table.license,
    script: SCRIPT_LABEL,
    named: wires.some((wire) => (wire.attrs?.named || []).length) ? 'model' : 'none',
    notes: table.notes || [],
  });
  return `${header}\n${wires.map(formatWire).join('\n')}\n`;
}

/**
 * Write `items` (wires without ids) into the table's shard files, assigning ids per shard.
 * Returns { files, shards: [{ shardNo, wires }], resumed, written }.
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
  const existing = append ? readTableShards(dir, table.baseName) : [];
  const resumed = existing.reduce((n, shard) => n + shard.wires.length, 0);
  const fresh = items.slice(resumed);
  const chunks = existing.map((shard) => ({ shardNo: shard.shardNo, wires: [...shard.wires] }));
  const files = existing.map((shard) => shard.file);
  if (!fresh.length) return { files, shards: chunks, resumed, written: 0 };

  let cursor = 0;
  while (cursor < fresh.length) {
    const current = chunks[chunks.length - 1];
    const room = current ? size - current.wires.length : 0;
    if (current && room > 0) {
      const shardNo = current.shardNo;
      let seq = lastSequence(current.wires);
      for (const item of fresh.slice(cursor, cursor + room)) {
        seq += 1;
        current.wires.push({ id: shardWireId(table.idPrefix, shardNo, seq), type: item.type, attrs: item.attrs });
      }
      cursor += Math.min(room, fresh.length - cursor);
      continue;
    }
    const shardNo = current ? current.shardNo + 1 : 1;
    chunks.push({ shardNo, wires: [] });
  }

  if (validate) {
    for (const chunk of chunks) {
      validate(chunk.wires, shardFileName(table.baseName, chunk.shardNo));
    }
  }
  for (const chunk of chunks) {
    const file = join(dir, shardFileName(table.baseName, chunk.shardNo));
    writeFileSync(file, renderShard({ table, world, shardNo: chunk.shardNo, wires: chunk.wires }), 'utf8');
  }
  return { files: chunks.map((chunk) => join(dir, shardFileName(table.baseName, chunk.shardNo))), shards: chunks, resumed, written: fresh.length };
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

export async function runChatKnowledgeImport({ limit = null, shardSize = DEFAULT_SHARD_SIZE, append = false } = {}) {
  mkdirSync(PRACTICAL_DIR, { recursive: true });
  mkdirSync(CACHE_DATASET_DIR, { recursive: true });

  const dollyPath = join(CACHE_DATASET_DIR, 'databricks-dolly-15k.jsonl');
  const truthfulPath = join(CACHE_DATASET_DIR, 'TruthfulQA.csv');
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
    writeTableShards({ dir: PRACTICAL_DIR, table, items: items.slice(0, cap(table)), shardSize, append, validate: validateBatch });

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

  // 2. Databricks Dolly-15k (90% compiled into open_qa / general_qa; 10% strictly held out!)
  const dollyLines = readFileSync(dollyPath, 'utf8').split('\n').filter(Boolean);
  const dollyOpen = [];
  const dollyGeneral = [];
  const heldOut = [];

  const openCap = cap(TABLES.dollyOpenQa);
  const generalCap = cap(TABLES.dollyGeneral);
  for (const line of dollyLines) {
    let row;
    try { row = JSON.parse(line); } catch { continue; }
    if (!isGoodDollyItem(row)) continue;

    const q = cleanText(row.instruction);
    const { answer, detail } = splitSentencesKeepClean(row.response);
    if (!answer) continue;

    if (splitHashBucket(q) === 0) {
      heldOut.push({ source: 'dolly-15k', category: row.category, question: q, expected: answer });
      continue;
    }

    const kws = extractKeywords(q);
    const qtype = detectQType(q);
    const topic = q.replace(/[?!.]+$/, '').slice(0, 80);

    if (row.category === 'open_qa' && dollyOpen.length < openCap) {
      dollyOpen.push(makeQaWire({
        topic,
        category: 'open_qa',
        qtype,
        keywords: kws,
        question: q,
        answer,
        detail,
        source: 'databricks-dolly-15k/open_qa',
      }));
    } else if (row.category === 'general_qa' && dollyGeneral.length < generalCap) {
      dollyGeneral.push(makeQaWire({
        topic,
        category: 'general_qa',
        qtype,
        keywords: kws,
        question: q,
        answer,
        detail,
        source: 'databricks-dolly-15k/general_qa',
      }));
    }
  }

  const openQa = write(TABLES.dollyOpenQa, dollyOpen);
  const generalQa = write(TABLES.dollyGeneral, dollyGeneral);

  // 3. TruthfulQA (90% myth-busting & factual answers; 10% strictly held out!)
  const csvRows = parseCsvRows(readFileSync(truthfulPath, 'utf8')).slice(1);
  const truthfulWires = [];
  for (const r of csvRows) {
    const [, category, rawQ, bestAns, bestWrong] = r;
    const q = cleanText(rawQ);
    const a = cleanText(bestAns);
    const wrong = cleanText(bestWrong);
    if (!q || !a || a.length < 15) continue;
    const kws = extractKeywords(q);
    if (kws.length < 2) continue;

    if (splitHashBucket(q) === 0) {
      heldOut.push({ source: 'truthfulqa', category: category || 'TruthfulQA', question: q, expected: a, myth: wrong });
      continue;
    }

    const qtype = detectQType(q);
    truthfulWires.push(makeQaWire({
      topic: `${q.replace(/[?!.]+$/, '').slice(0, 72)} (${category || 'Fact'})`,
      category: 'truthful',
      qtype,
      keywords: kws,
      question: q,
      answer: a.endsWith('.') ? a : `${a}.`,
      myth: wrong && wrong !== a && wrong !== 'I have no comment' ? wrong : '',
      source: `TruthfulQA/${category || 'General'}`,
    }));
  }

  const truthful = write(TABLES.truthful, truthfulWires);

  console.log({
    guides: { wires: guides.written + guides.resumed, shards: guides.shards.length },
    dollyOpen: { wires: openQa.written + openQa.resumed, shards: openQa.shards.length },
    dollyGeneral: { wires: generalQa.written + generalQa.resumed, shards: generalQa.shards.length },
    truthful: { wires: truthful.written + truthful.resumed, shards: truthful.shards.length },
    written: guides.written + openQa.written + generalQa.written + truthful.written,
    heldOutReserved: heldOut.length,
    limit: limit === null ? 'table defaults' : limit,
    shardSize,
    append,
  });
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
    console.log('  --limit N        cap the wires of every table (default: each table\'s own cap, 950 for the dolly tables)');
    console.log(`  --shard-size N   wires per shard file; past N the table continues in <name>-2.sop, -3.sop (default ${DEFAULT_SHARD_SIZE})`);
    console.log('  --append         resume from the last wire id on disk instead of rewriting the files');
    process.exit(0);
  }
  runChatKnowledgeImport(options).catch((err) => {
    console.error('Chat knowledge import failed:', err);
    process.exit(1);
  });
}
