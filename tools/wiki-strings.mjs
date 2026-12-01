/**
 * tools/wiki-strings.mjs — the two string tables of the generated wiki, and the lookup used by
 * `tools/build-wiki.mjs`.
 *
 * Why this file exists: `docs/wiki/**` is generated in TWO languages from one generator. Every
 * user-visible string the generator emits is a lookup here, never a literal that bypasses it.
 *
 * The tables
 * ----------
 * 1. `UI` — the chrome (brand, footer, arias, pills, the "all documentation" link). Two columns,
 *    `en` and `ro`, side by side in this file, because these strings are few and structural.
 * 2. `NARRATIVE` — the prose, table headers and page titles/intros: two columns in
 *    `tools/wiki-strings-ro/part-N.json` (English, one JSON string per line, ORDER IS THE KEY) and
 *    `tools/wiki-strings-ro/part-N.txt` (Romanian, line i = translation of line i). A `-` in the
 *    .txt column means "this is an identifier, leave it English" (data cells, wire names, counts).
 *    A line count mismatch fails the build, so the two columns cannot drift silently.
 *
 * `t(text)` is the narrative lookup: in English it returns the source, in Romanian it returns the
 * translated column and falls back to English for anything that is not in the table (identifiers,
 * generated data cells). `ui(key)` is the chrome lookup. Nothing here has dependencies.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const RO_DIR = join(HERE, 'wiki-strings-ro');

export const LANGS = ['en', 'ro'];
export const DEFAULT_LANG = 'ro';

/** Chrome strings: `{en, ro}`. `{var}` placeholders are filled by `ui(key, vars)`. */
export const UI = {
  brand: { en: 'sop-to-action wiki', ro: 'wiki sop-to-action' },
  brandSub: { en: 'generated from the repo data', ro: 'generat din datele din repo' },
  navAria: { en: 'Open navigation', ro: 'Deschide navigarea' },
  allDocs: { en: 'All documentation', ro: 'Toată documentația' },
  srcPrefix: { en: 'source:', ro: 'sursă:' },
  yes: { en: 'yes', ro: 'da' },
  no: { en: 'no', ro: 'nu' },
  langSwitchAria: { en: 'Language', ro: 'Limba' },
  footer: {
    en: 'Generated at {at} — run <code>npm run wiki:build</code> (or <code>node tools/build-wiki.mjs</code>)'
      + ' to refresh. Every table on this page is read from the repository at build time; regenerate'
      + ' after changing <code>schemas/</code>, <code>worlds/</code>, <code>knowledge/</code> or'
      + ' <code>eval/</code>. Back to the {hub}.',
    ro: 'Generat la {at} — rulează <code>npm run wiki:build</code> (sau <code>node tools/build-wiki.mjs</code>)'
      + ' pentru a regenera. Fiecare tabel din pagină este citit din repository la build; regenerează'
      + ' după ce schimbi <code>schemas/</code>, <code>worlds/</code>, <code>knowledge/</code> sau'
      + ' <code>eval/</code>. Înapoi la {hub}.',
  },
  identifiersNote: {
    en: 'Table headers, keys, wire types and op signatures are identifiers: they stay in English in both languages.'
      + ' Cue lists, dataset names and quoted reply templates are verbatim repository data, shown as stored.',
    ro: 'Titlurile de coloană, cheile, tipurile de wire și semnăturile de op sunt identificatori: rămân în engleză în ambele limbi.'
      + ' Listele de cue-uri, numele de dataset și șabloanele de răspuns citate sunt date verbatim din repository, afișate exact cum sunt stocate.',
  },
  allowLabel: { en: 'allow:', ro: 'allow:' },
  whenLabel: { en: 'when:', ro: 'when:' },
  unlessLabel: { en: 'unless:', ro: 'unless:' },
  argLabel: { en: 'arg:', ro: 'arg:' },
  emitLabel: { en: 'emit', ro: 'emite' },
  onlyWhenNothing: { en: 'only when nothing resolved', ro: 'doar când nimic nu s-a rezolvat' },
};

/**
 * Sentences that interpolate live data (counts, file names, enforcer lists). A snapshot of the
 * rendered sentence goes stale as soon as the data moves, so these live here as templates with
 * `{0}`/`{1}`… placeholders filled by `tn()`; the substituted parts are already rendered HTML and are
 * never translated themselves.
 */
export const TEMPLATES = {
  'Judge tasks currently on disk ({0}): {1}. No `scores.json` yet.': {
    ro: 'Sarcini de judge pe disc ({0}): {1}. Încă nu există `scores.json`.',
  },
  'Judge tasks currently on disk ({0}): {1}. Scores: {2}.': {
    ro: 'Sarcini de judge pe disc ({0}): {1}. Scoruri: {2}.',
  },
  'closed={0} · 1 slot key · enforced by: {1}': {
    ro: 'închis={0} · 1 cheie de slot · impus de: {1}',
  },
  'closed={0} · {1} slot keys · enforced by: {2}': {
    ro: 'închis={0} · {1} chei de slot · impus de: {2}',
  },
};

/** Narrative tables: `part-N.json` (English) + `part-N.txt` (Romanian, one line per entry). */
const NARRATIVE_RO = new Map();
const STALE = new Set();
let used = new Set();
let entryCount = 0;

/**
 * Sentences that quote live counts ("holds <b>10,502</b> wires in <b>79</b> files") change every time
 * the data changes, so an exact-key table goes stale on its own. `NUM_SHAPE_RO` indexes the same
 * translations with every number replaced by a placeholder and no exact match; a hit re-injects the
 * numbers of the string being translated, in order. Only strings with numbers are indexed, and only
 * long ones (a bare "31" would collide with everything).
 */
const NUM_SHAPE_RO = new Map();
const NUM = /\d[\d.,]*/g;
const numShape = (text) => text.replace(NUM, '\u0000');
const numTokens = (text) => text.match(NUM) || [];

function loadNarrative() {
  if (!existsSync(RO_DIR)) return;
  const parts = readdirSync(RO_DIR).filter((name) => /^part-\d+\.json$/.test(name)).sort();
  for (const file of parts) {
    const base = file.replace(/\.json$/, '');
    const keys = JSON.parse(readFileSync(join(RO_DIR, file), 'utf8'));
    if (!Array.isArray(keys)) throw new Error(`${file}: expected a JSON array of English strings`);
    entryCount += keys.length;
    const txtPath = join(RO_DIR, `${base}.txt`);
    if (!existsSync(txtPath)) throw new Error(`${base}.txt is missing (the Romanian column of ${file})`);
    const raw = readFileSync(txtPath, 'utf8').replace(/\r\n?/g, '\n');
    const lines = raw.endsWith('\n') ? raw.slice(0, -1).split('\n') : raw.split('\n');
    if (lines.length !== keys.length) {
      throw new Error(`${base}.txt has ${lines.length} lines but ${file} has ${keys.length} English strings —`
        + ' the columns are line-aligned, fix the translation file.');
    }
    keys.forEach((key, index) => {
      const value = lines[index];
      if (typeof value === 'string' && value.trim() !== '' && value.trim() !== '-') {
        NARRATIVE_RO.set(key, value);
        STALE.add(key);
        const tokens = numTokens(value);
        if (tokens.length && numTokens(key).length === tokens.length && key.length > 24) {
          NUM_SHAPE_RO.set(numShape(key), { key, roShape: numShape(value), slots: tokens.length });
        }
      }
    });
  }
}

loadNarrative();

let lang = 'en';

export function setLang(next) {
  if (!LANGS.includes(next)) throw new Error(`unknown language: ${next}`);
  lang = next;
}

export function getLang() {
  return lang;
}

/**
 * Strings that fell back to English while rendering Romanian. Only prose-shaped ones are recorded:
 * a bare identifier (`turn.intent`) or a data cell (`cap=foo order=1`) is *meant* to stay English, so
 * reporting those would drown the real gaps. `narrativeReport()` surfaces the list.
 */
const MISSES = new Set();
const PROSEISH = /(?:^|[\s>])([A-Za-z']{3,}\s+){2,}[A-Za-z']{3,}/;

function recordMiss(text) {
  if (MISSES.size >= 400) return;
  const stripped = text.replace(/<[^>]*>/g, ' ').replace(/`[^`]*`/g, ' ').replace(/&[a-z#0-9]+;/g, ' ');
  if (PROSEISH.test(stripped)) MISSES.add(text);
}

/** Narrative lookup. English passthrough; Romanian looks up the table, English fallback. */
export function t(text) {
  if (typeof text !== 'string') return text;
  if (lang === 'en') return text;
  const ro = NARRATIVE_RO.get(text);
  if (ro !== undefined) {
    used.add(text);
    return ro;
  }
  const shape = NUM_SHAPE_RO.get(numShape(text));
  if (shape === undefined) {
    recordMiss(text);
    return text;
  }
  const numbers = numTokens(text);
  if (numbers.length !== shape.slots) {
    recordMiss(text);
    return text;
  }
  let next = 0;
  const filled = shape.roShape.replace(/\u0000/g, () => numbers[next++]);
  used.add(shape.key);
  return filled;
}

/** Chrome lookup with `{var}` placeholders. */
export function ui(key, vars = {}) {
  const entry = UI[key];
  if (!entry) throw new Error(`wiki-strings: unknown UI key "${key}"`);
  let out = entry[lang] ?? entry.en;
  for (const [name, value] of Object.entries(vars)) out = out.split(`{${name}}`).join(String(value));
  return out;
}

/**
 * Template lookup: `template` is the English sentence with `{0}`/`{1}`… slots, `parts` are the
 * rendered fragments. The parts are never translated here (they are data, code spans or links);
 * only the sentence around them is. An unknown template renders in English and is reported.
 */
export function tn(template, parts = []) {
  const entry = lang === 'en' ? null : TEMPLATES[template];
  if (lang !== 'en' && !entry) recordMiss(template);
  const text = entry ? entry[lang] ?? entry.en : template;
  return text.replace(/\{(\d+)\}/g, (match, index) => {
    const value = parts[Number(index)];
    return value === undefined ? match : String(value);
  });
}

/** Build report: how much of the Romanian column was exercised, and which entries went stale. */
export function narrativeReport() {
  const stale = [...STALE].filter((key) => !used.has(key));
  return { entries: entryCount, translated: NARRATIVE_RO.size, used: used.size, stale, misses: [...MISSES] };
}

/** Reset the "used" bookkeeping (called before each full build). */
export function resetUsage() {
  used = new Set();
  MISSES.clear();
}
