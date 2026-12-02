import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';
import {
  DEFAULT_CULTURE_DIR,
  DEFAULT_DOMAINS_ROOT,
  DEFAULT_KNOWLEDGE_DIR,
  DEFAULT_PRACTICAL_DIR,
  discoverDomains,
  discoverSkwWorlds,
} from '../storage/sop-discovery.mjs';
import { MemoryStore } from '../storage/memory-store.mjs';
import { SQLiteStore } from '../storage/sqlite-store.mjs';
import { lemmatizeNoun, STOP_WORDS } from './lemmatize.mjs';
import { DEFAULT_PREFS_DIR, PreferenceStore } from './preferences.mjs';
import { contentTokens, cosineInt8, isStopWord } from '../vsa/hdc.mjs';

/** Numeric slot value of a policy wire, or null when the wire does not carry it. */
function numberOrNull(wire, key) {
  const raw = attrFirst(wire, key);
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

export const DEFAULT_SALIENCE_FILE = fileURLToPath(
  new URL('../../knowledge/rules/retrieval/salience.sop', import.meta.url),
);
const DEFAULT_SALIENCE_SCHEMA = fileURLToPath(
  new URL('../../schemas/w.s2a.salience.schema.sop', import.meta.url),
);

/**
 * Retrieval salience policy — the `salience.rule` wires of knowledge/rules/retrieval/salience.sop,
 * schema-validated and indexed by question kind. Everything the ranker needs to know about
 * preference order, eligibility gates, answer-text filters and score floors comes from here; the
 * catalog and the strategies only *apply* it, they never encode a topic or a phrase.
 */
export class SaliencePolicy {
  constructor({ rules = [] } = {}) {
    this.rules = [...rules].sort((a, b) => b.priority - a.priority);
  }

  static load({ filePath = DEFAULT_SALIENCE_FILE, extraFiles = [], schemaFiles = null } = {}) {
    const files = [filePath, ...extraFiles].filter((f) => existsSync(f));
    if (!files.length) return new SaliencePolicy();
    const wires = files
      .flatMap((f) => parseSop(readFileSync(f, 'utf8')).filter((w) => w.type === 'salience.rule'));
    const schemas = schemaFiles || (existsSync(DEFAULT_SALIENCE_SCHEMA) ? [DEFAULT_SALIENCE_SCHEMA] : []);
    if (schemas.length && wires.length) {
      const check = new SchemaValidator(schemas).validate(wires);
      if (!check.ok) {
        throw new Error(`Invalid salience.rule data in ${files.join(', ')}: ${JSON.stringify(check.violations.slice(0, 5))}`);
      }
    }
    return new SaliencePolicy({
      rules: wires.map((w) => ({
        id: w.id,
        name: attrFirst(w, 'name', ''),
        kind: attrFirst(w, 'kind', ''),
        qKinds: attrValues(w, 'q_kind').map(String),
        whenIntent: attrValues(w, 'when_intent').map(String),
        unlessIntent: attrValues(w, 'unless_intent').map(String),
        sources: attrValues(w, 'source').map(String),
        before: attrValues(w, 'before').map(String),
        categories: attrValues(w, 'category').map(String),
        answerCues: attrValues(w, 'answer_cue').map((s) => String(s).toLowerCase()),
        minMatchedContentTokens: attrFirst(w, 'min_matched_content_tokens') !== undefined
          ? Number(attrFirst(w, 'min_matched_content_tokens'))
          : null,
        minScore: attrFirst(w, 'min_score') !== undefined ? Number(attrFirst(w, 'min_score')) : null,
        allowMyth: attrFirst(w, 'allow_myth') === 'true' ? true : (attrFirst(w, 'allow_myth') === 'false' ? false : null),
        allowSingle: attrFirst(w, 'allow_single', null),
        allowRetrieval: attrFirst(w, 'allow_retrieval') === 'false' ? false : null,
        onViolation: attrFirst(w, 'on_violation', 'drop'),
        priority: Number(attrFirst(w, 'priority', 50)),
        wVsaCos: numberOrNull(w, 'w_vsa_cos'),
        vsaMinCos: numberOrNull(w, 'vsa_min_cos'),
        vsaParaphraseAdmitCos: numberOrNull(w, 'vsa_paraphrase_admit_cos'),
        vsaExcludeSlots: attrFirst(w, 'vsa_exclude_slots') !== undefined
          ? String(attrFirst(w, 'vsa_exclude_slots'))
          : null,
        prefetchTopK: numberOrNull(w, 'prefetch_top_k'),
        prefetchMinCos: numberOrNull(w, 'prefetch_min_cos'),
        prefetchLshLimit: numberOrNull(w, 'prefetch_lsh_limit'),
        prefetchHubFanout: numberOrNull(w, 'prefetch_hub_fanout'),
      })),
    });
  }

  /** Rules of a family that apply to this question kind (an empty q_kind list means "any"). */
  forKind(kind, qKind) {
    return this.rules.filter((r) => r.kind === kind && (!r.qKinds.length || (qKind && r.qKinds.includes(qKind))));
  }

  _firstValue(kind, qKind, key, fallback = null) {
    for (const rule of this.forKind(kind, qKind)) {
      if (rule[key] !== null && rule[key] !== undefined) return rule[key];
    }
    return fallback;
  }

  /** Is practical/entity retrieval allowed at all for a turn carrying these intent kinds? */
  allowsRetrieval(intents = []) {
    const kinds = new Set(intents);
    for (const rule of this.rules) {
      if (rule.allowRetrieval !== false) continue;
      if (!rule.whenIntent.some((k) => kinds.has(k))) continue;
      if (rule.unlessIntent.some((k) => kinds.has(k))) continue;
      return false;
    }
    return true;
  }

  /** Which intent kinds make a retrieval-free turn still emit a spoken move (from the constraints). */
  minMatchedContentTokens(qKind) {
    return this._firstValue('gate', qKind, 'minMatchedContentTokens', 1);
  }

  minScore(qKind) {
    return this._firstValue('gate', qKind, 'minScore', this._firstValue('floor', qKind, 'minScore', 0));
  }

  scoreFloor(qKind) {
    return this._firstValue('floor', qKind, 'minScore', 0);
  }

  allowSingle(qKind) {
    return this._firstValue('gate', qKind, 'allowSingle', 'never');
  }

  allowsMyth(qKind) {
    return this._firstValue('gate', qKind, 'allowMyth', qKind ? false : true);
  }

  /**
   * What to do with a row that carries a `myth` note when the question kind may not use it:
   * `drop` (the row is ineligible) or `demote` (the row may answer, its misconception note is
   * withheld). `demote` is why a legitimate question about a misconception still gets its answer
   * while a definition never ends in "(a common misconception is …)".
   */
  mythOnViolation(qKind) {
    for (const rule of this.forKind('gate', qKind)) {
      if (rule.allowMyth !== false || rule.onViolation === 'drop') continue;
      return rule.onViolation;
    }
    return 'drop';
  }

  /** Minimum confidence a rewritten (spell_inferred) referent needs before it may anchor an answer. */
  minEntityConfidence() {
    for (const rule of this.rules) {
      if (rule.name === 'min_entity_confidence' && rule.minScore !== null) return rule.minScore;
    }
    return 0.7;
  }

  /** Deniable answer-text cues (first-person dataset voice, benchmark abstentions). */
  artifactCues() {
    return this.forKind('filter', null).flatMap((r) => r.answerCues);
  }

  /** True when a dataset answer carries a cue that marks it as a benchmark artifact, not knowledge. */
  isArtifactAnswer(text) {
    const low = String(text ?? '').toLowerCase();
    if (!low) return false;
    return this.artifactCues().some((cue) => low.includes(cue));
  }

  /**
   * Definition-first source preferences for a question kind: an ordered list of
   * `{ world, attrs }` pairs derived from the `source="<world>:<attr>,<attr>"` data rows.
   */
  definitionSources(qKind) {
    const out = [];
    for (const rule of this.forKind('prefer', qKind)) {
      for (const spec of rule.sources) {
        const idx = spec.indexOf(':');
        if (idx <= 0) continue;
        const world = spec.slice(0, idx);
        const attrs = spec.slice(idx + 1).split(',').map((s) => s.trim()).filter(Boolean);
        if (attrs.length) out.push({ world, attrs });
      }
    }
    return out;
  }

  /**
   * The VSA semantic-fusion parameters for a question kind, assembled from the `kind=fusion` rows
   * (the first non-null value wins in priority order, so a kind-scoped row may override any single
   * knob of the generic row). These defaults are the "no fusion" baseline: they exist only so a
   * deployment that ships without the fusion wires keeps today's behaviour, never to encode a
   * tuned threshold in code — every tuned number lives in knowledge/rules/retrieval/salience.sop.
   */
  vsaFusion(qKind) {
    const out = {
      wVsaCos: 0,
      minCos: 0.14,
      paraphraseAdmitCos: 0.42,
      excludeSlots: [],
      prefetchTopK: 24,
      prefetchMinCos: 0.3,
      prefetchLshLimit: 120,
      prefetchHubFanout: 28,
    };
    const pick = (key, fallback) => this._firstValue('fusion', qKind, key, fallback);
    out.wVsaCos = pick('wVsaCos', out.wVsaCos);
    out.minCos = pick('minCos', out.minCos);
    out.paraphraseAdmitCos = pick('paraphraseAdmitCos', out.paraphraseAdmitCos);
    out.prefetchTopK = pick('prefetchTopK', out.prefetchTopK);
    out.prefetchMinCos = pick('prefetchMinCos', out.prefetchMinCos);
    out.prefetchLshLimit = pick('prefetchLshLimit', out.prefetchLshLimit);
    out.prefetchHubFanout = pick('prefetchHubFanout', out.prefetchHubFanout);
    // `vsa_exclude_slots` is ONE slot holding a comma list (myth,claim) — data, not code.
    const slots = this._firstValue('fusion', qKind, 'vsaExcludeSlots', '');
    out.excludeSlots = String(slots || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    return out;
  }
}


function isUpperInitial(str) {
  const code = String(str ?? '').charCodeAt(0);
  return code >= 65 && code <= 90;
}

function isLowerInitial(str) {
  const code = String(str ?? '').charCodeAt(0);
  return code >= 97 && code <= 122;
}

/** Entity types that are lexical entries (a word sense, an action recipe), never subject areas. */
const LEXICAL_TYPES = ['k.wsd.sense', 'k.words.sense', 'k.actions.action'];

/** A domain/shard label as a reply would say it: `k.geo` -> `geo`, `arts-literature` -> `arts literature`. */
function domainLabel(raw) {
  return String(raw ?? '')
    .replace(/^k\./, '')
    .replace(/[-_]+/g, ' ')
    .trim();
}

/** Levenshtein distance, iterative over two rows (a name suggestion, never a hot path). */
function editDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = row;
  }
  return prev[b.length];
}

/** Length of the shared leading run of two words. */
function sharedPrefix(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  return i;
}

const SKIP_K_SLOTS = new Set([
  'name', 'thing', 'drawing', 'in', 'at', 'kind', 'class', 'do', 'can', 'cannot',
  'has', 'does', 'about', 'where', 'called', 'colour_why', 'why', 'code', 'code2', 'formal',
  'independent', 'recognition', 'lat', 'lon', 'west', 'south', 'east', 'north',
  'size', 'size_rank', 'year', 'day_hours_about', 'orbit_days_about', 'orbit_years',
  'plain', 'gloss', 'steps', 'from', 'named', 'core', 'letter', 'accidental', 'number',
  'quality', 'root', 'mode', 'tonic', 'type',
]);

const GENERIC_SINGLE_CUES = new Set([
  ...STOP_WORDS,
  'has', 'have', 'with', 'made', 'make', 'comes', 'come', 'used', 'use', 'says', 'say',
  'people', 'thing', 'world', 'type', 'kind', 'long', 'high', 'when', 'where',
]);

/**
 * Allowed semantic-shard prefixes, discovered from the live data layout instead of a hardcoded
 * list: every published `k.*` world of the sop-knowledge-worlds catalog (`index.json` via
 * `discoverSkwWorlds`) plus every local knowledge domain under `knowledge/knowledge/`
 * (`culture/`, `practical/`, ... via `discoverDomains`). Dropping in a new SKW world or a new
 * local domain folder therefore requires ZERO code changes.
 */
export function discoverWorldPrefixes({
  knowledgeDir = DEFAULT_KNOWLEDGE_DIR,
  domainsRoot = DEFAULT_DOMAINS_ROOT,
} = {}) {
  const prefixes = new Set();
  for (const world of discoverSkwWorlds(knowledgeDir)) prefixes.add(`${world}/`);
  for (const domain of discoverDomains(domainsRoot)) prefixes.add(`${domain}/`);
  return [...prefixes].sort();
}

const IGNORED_SHARDS = new Set([
  'k.animals/shards/words',
  'k.space/shards/words',
  'k.geo/shards/words',
  'k.food/shards/words',
  'k.music/shards/words',
  'k.people/shards/words',
  'k.words/shards/words',
]);

const META_ATTRS = new Set([
  'name', 'core.source', 'named', 'derived', 'drawing', 'code', 'wikidata',
  'lat', 'lon', 'west', 'south', 'east', 'north', 'independent',
  'thing', 'sense', 'qid', 'domain', 'title',
]);

const K_WORDS_DEFINITION_KEYS = new Set(['gloss', 'is_a', 'instance_of', 'part_of']);

function typeSalience(type) {
  if (type === 'k.geo.country' || type === 'k.space.body') return 100;
  if (type === 'k.wsd.sense') return 96;
  if (type === 'k.culture.item' || type === 'k.geo.continent') return 95;
  if (type === 'k.animals.animal') return 90;
  if (type === 'k.food.food' || type === 'k.music.key' || type === 'k.music.chord') return 85;
  if (type === 'k.commonsense.thing' || type === 'k.attributes.thing' || type === 'k.parts.whole') return 75;
  if (type === 'k.kinds.parent') return 65;
  if (type === 'k.words.sense') return 60;
  if (type === 'k.geo.city') return 50;
  if (type === 'k.geo.river' || type === 'k.geo.mountain' || type === 'k.geo.lake' || type === 'k.geo.desert') return 40;
  return 50;
}

/**
 * Pure SOP-backed semantic catalog powered by pluggable `storage` (`memory` | `sqlite`).
 * Primary data resides strictly in `.sop` files (zero `.json` vocabulary files).
 */
export class KnowledgeCatalog {
  constructor({
    storage = 'memory',
    sqlitePath,
    store = null,
    knowledgeDir = process.env.SOP_KNOWLEDGE_DIR || DEFAULT_KNOWLEDGE_DIR,
    cultureDir = process.env.SOP_CULTURE_DIR || DEFAULT_CULTURE_DIR,
    practicalDir = process.env.SOP_PRACTICAL_DIR || DEFAULT_PRACTICAL_DIR,
    prefsDir = process.env.SOP_PREFS_DIR || DEFAULT_PREFS_DIR,
    preferenceStore = null,
    domainsRoot = process.env.SOP_DOMAINS_ROOT || DEFAULT_DOMAINS_ROOT,
    localWorlds = [],
    salienceFile = DEFAULT_SALIENCE_FILE,
    extraSalienceFiles = [],
  } = {}) {
    this.knowledgeDir = resolve(knowledgeDir);
    this.cultureDir = resolve(cultureDir);
    this.practicalDir = resolve(practicalDir);
    this.domainsRoot = resolve(domainsRoot);
    this.worldPrefixes = discoverWorldPrefixes({
      knowledgeDir: this.knowledgeDir,
      domainsRoot: this.domainsRoot,
    });
    this.storageName = storage;

    if (store) {
      this.store = store;
      this.ownStore = false;
    } else if (storage === 'sqlite') {
      this.store = new SQLiteStore({
        dbPath: sqlitePath,
        knowledgeDir: this.knowledgeDir,
        cultureDir: this.cultureDir,
        practicalDir: this.practicalDir,
        localWorlds,
      });
      this.ownStore = true;
    } else {
      this.store = new MemoryStore({
        knowledgeDir: this.knowledgeDir,
        cultureDir: this.cultureDir,
        practicalDir: this.practicalDir,
        localWorlds,
      });
      this.ownStore = true;
    }

    this.storeStats = this.store.open();
    this.loadedShards = new Set();
    this.entities = new Map();
    this.rawWires = [];
    this.topicBridges = new Map();
    this.entityAliases = new Map();
    this.lexicalMap = new Map();
    this.maxLexicalNgram = 1;
    // Optional semantic index (src/vsa/index.mjs). Absent => every fusion path is a no-op and
    // retrieval behaves exactly as it did before M3.
    this.vsa = null;
    this.prefs = preferenceStore ?? new PreferenceStore({ dir: prefsDir });
    this.agentPrefs = this.prefs.all();
    this.salience = SaliencePolicy.load({ filePath: salienceFile, extraFiles: extraSalienceFiles });
    this.customBridges = [];
    this.topicSeeds = [];
    this.bridgeAssocs = [];
    this.bridgeInsights = [];
    this.practicalQas = [];
    this.practicalByKw = new Map();
    this.wsdByWord = new Map();
    // Verb lemmas the lexical world declares (`k.words.sense pos=verb`). Used by the realizer to
    // detect a verb-initial gloss ("writes (books …)") so no indefinite article is inserted
    // before it. Populated lazily as word shards load; empty => every gloss is treated as a noun.
    this.verbLemmas = new Set();

    this._bootstrapFromStore();
  }

  _bootstrapFromStore() {
    for (const rec of this.store.getByRole('lexical')) {
      if (rec.wire?.type === 'core.word') this._ingestLexicalWire(rec.wire);
    }

    for (const rec of this.store.getByRole('local')) {
      this._ingestLocalOrFactWire(rec.wire, rec.shardId);
    }

    // Eagerly hydrate geographic entity aliases, general culture headers, and practical QA index
    this.loadShard('k.geo/shards/aliases');
    this.loadShard('k.geo/shards/psys2-countries');
    for (const rec of this.store.getByType('k.culture.item')) {
      this._ingestFactWire(rec.wire, rec.shardId);
    }
    for (const rec of this.store.getByType('core.word')) {
      if (rec.shardId.startsWith('culture/')) this._ingestEntityAliasWire(rec.wire);
    }
    for (const rec of this.store.getByType('k.practical.qa')) {
      this._ingestPracticalWire(rec.wire, rec.shardId);
    }
  }

  /**
   * Attach the optional VSA index (`src/vsa/index.mjs`). An absent index is stored as null so every
   * caller has one test — `catalog.vsa` — instead of probing the file system.
   */
  attachVsaIndex(vsa) {
    this.vsa = vsa && !vsa.absent ? vsa : null;
    return this.vsa;
  }

  /**
   * The turn's attention vector: the superposition of its content stems in the VSA space.
   * Returns null without an index, so "metric unavailable" never degrades into "cosine 0".
   */
  vsaQueryVector(tokens = []) {
    const vsa = this.vsa;
    if (!vsa || vsa.absent) return null;
    const stems = [...new Set(tokens.map((t) => String(t ?? '').trim().toLowerCase()))]
      .filter((t) => t.length >= 2 && !isStopWord(t));
    if (!stems.length) return null;
    return vsa.encodeTokens(stems);
  }

  /**
   * A candidate's vector: its own indexed wire vector when the index knows the wire, otherwise the
   * superposition of its question/answer/keyword text (learned token vectors, basis as fallback).
   */
  vsaCandidateVector(candidate) {
    const vsa = this.vsa;
    if (!vsa || vsa.absent || !candidate) return null;
    const direct = candidate.wireId ? vsa.wireVectorById(candidate.wireId) : null;
    if (direct) return direct;
    const text = [candidate.question, candidate.answer, candidate.detail, (candidate.keywords || []).join(' ')]
      .filter(Boolean)
      .join(' ');
    return vsa.encodeTokens(contentTokens(text));
  }

  /** Cosine between the turn's attention vector and one candidate (null when unavailable). */
  vsaCandidateCosine(queryVector, candidate) {
    if (!queryVector) return null;
    const vec = this.vsaCandidateVector(candidate);
    if (!vec) return null;
    return cosineInt8(queryVector, vec);
  }

  _ingestPracticalWire(w, shardId) {
    const kws = attrValues(w, 'keywords').map((k) => k.toLowerCase());
    if (!kws.length) return;
    const item = {
      wireId: w.id,
      shardId,
      topic: attrFirst(w, 'topic', ''),
      category: attrFirst(w, 'category', 'general_qa'),
      qtype: attrFirst(w, 'qtype', 'general'),
      keywords: kws,
      question: attrFirst(w, 'question', ''),
      answer: attrFirst(w, 'answer', ''),
      detail: attrFirst(w, 'detail', ''),
      myth: attrFirst(w, 'myth', ''),
      source: attrFirst(w, 'core.source', shardId),
    };
    const idx = this.practicalQas.length;
    this.practicalQas.push(item);
    for (const kw of new Set(kws)) {
      if (!this.practicalByKw.has(kw)) this.practicalByKw.set(kw, []);
      this.practicalByKw.get(kw).push(idx);
    }
  }

  /**
   * Pure IDF-weighted symbolic matcher against `k.practical.qa` items (everyday guides, Dolly-15k, TruthfulQA).
   *
   * Every eligibility decision comes from the salience policy data (`this.salience`):
   *   - `min_matched_content_tokens` distinct content STEMS after lemmatization ("interesting" and
   *     "interest" count once) unless the policy allows a single-token hit for that family;
   *   - `min_score` floor, so a weak lexical brush cannot answer a definition question;
   *   - `allow_myth` — a row carrying a documented misconception answers only claim checks;
   *   - `answer_cue` filters, which drop benchmark artifacts and first-person dataset voice.
   * `qKind` (a `turn.question` kind) selects the per-kind rules; callers that pass none get the
   * kind-independent gates only.
   */
  matchPracticalQa({ tokens = [], qType = 'general', limit = 3, qKind = null } = {}) {
    const POLICY = this.salience;
    const Q_STOP = new Set([
      'what', 'who', 'why', 'how', 'when', 'where', 'which', 'the', 'and', 'for', 'are', 'was',
      'were', 'does', 'did', 'can', 'could', 'would', 'should', 'have', 'has', 'had', 'with',
      'from', 'into', 'about', 'that', 'this', 'you', 'your', 'give', 'tell',
    ]);
    const uniqTokens = [...new Set(tokens.map((t) => String(t).trim().toLowerCase()).filter((t) => t.length >= 3))];
    if (!uniqTokens.length || !this.practicalQas.length) return [];
    const contentQuery = uniqTokens.filter((t) => !Q_STOP.has(t));

    const minStems = Math.max(1, POLICY.minMatchedContentTokens(qKind) || 1);
    const minScore = POLICY.minScore(qKind) || 0;
    const allowSingle = POLICY.allowSingle(qKind);
    const allowMyth = POLICY.allowsMyth(qKind);
    // VSA semantic fusion (kind=fusion policy data). Everything below is inert — byte-identical
    // to the lexical-only ranker — when no index is attached or the policy keeps w_vsa_cos=0.
    const fusion = POLICY.vsaFusion(qKind);
    const queryVector = fusion.wVsaCos > 0 ? this.vsaQueryVector(uniqTokens) : null;

    const scores = new Map();
    const matchedTokens = new Map();
    const minDfMap = new Map();

    for (const tok of uniqTokens) {
      const bucket = this.practicalByKw.get(tok);
      if (!bucket || !bucket.length) continue;
      const df = bucket.length;
      if (df > 220) continue; // skip noisy ultra-frequent tokens
      const idf = 1 / Math.log(2 + df);
      for (const idx of bucket) {
        scores.set(idx, (scores.get(idx) || 0) + idf);
        if (!matchedTokens.has(idx)) matchedTokens.set(idx, []);
        matchedTokens.get(idx).push(tok);
        const curMin = minDfMap.get(idx) ?? Infinity;
        if (df < curMin) minDfMap.set(idx, df);
      }
    }

    const candidates = [];
    for (const [idx, baseScore] of scores.entries()) {
      const qa = this.practicalQas[idx];
      const hits = matchedTokens.get(idx) || [];
      const matched = hits.length;
      // Distinct content stems: "interesting"/"interest"/"interesting?" never inflate the count.
      const matchedStems = new Set(hits.filter((t) => !Q_STOP.has(t)).map((t) => lemmatizeNoun(t)));
      const stemCount = matchedStems.size || matched;
      const minDf = minDfMap.get(idx) ?? 999;
      const isGuide = qa.shardId?.includes('everyday-guides') || qa.shardId?.includes('challenges');
      const singleAllowed = (allowSingle === 'guide' && isGuide && matched === 1 && minDf <= 20)
        || (allowSingle === 'qtype_match' && matched === 1 && contentQuery.length <= 1 && minDf <= 6 && qa.qtype === qType);
      const coverage = matched / Math.max(2, Math.min(qa.keywords.length, uniqTokens.length));
      const qOverlap = matched / Math.max(1, uniqTokens.length);
      const lexicalShort = stemCount < minStems && !singleAllowed;
      const lexicalWeak = coverage < 0.25 && qOverlap < 0.34;

      // Semantic fusion: the cosine of the turn's attention vector against this candidate decides
      // whether a weak lexical brush survives (veto) and whether a paraphrase is admitted at all.
      // The thresholds are the `kind=fusion` policy rows; no number below is a tuned constant.
      const cos = queryVector ? this.vsaCandidateCosine(queryVector, qa) : null;
      if (cos !== null) {
        const slotBlocked = fusion.excludeSlots.some((slot) => String(qa[slot] ?? '').trim());
        if (lexicalShort) {
          // Paraphrase rescue: almost no shared word, but the meaning is close enough to admit.
          if (slotBlocked || cos < fusion.paraphraseAdmitCos) continue;
        } else if (lexicalWeak) {
          // A weak lexical brush only survives on semantic support.
          if (cos < fusion.minCos) continue;
        } else if (cos < fusion.minCos) {
          // A strong lexical hit that is semantically alien (the werewolf-for-"moon" class).
          continue;
        }
      } else {
        if (lexicalShort) continue;
        if (lexicalWeak) continue;
      }

      // A documented misconception answers only a claim check: elsewhere the policy decides
      // whether the row is dropped or merely loses its misconception note (`on_violation`).
      let myth = qa.myth;
      if (qa.myth && !allowMyth) {
        if (POLICY.mythOnViolation(qKind) === 'drop') continue;
        myth = '';
      }
      if (POLICY.isArtifactAnswer(`${qa.answer} ${qa.detail}`)) continue;

      let total = baseScore * (1 + coverage);
      if (cos !== null) total += fusion.wVsaCos * cos;
      if (qa.qtype === qType) total += 0.35;
      if (qa.category === 'howto' && (qType === 'tips' || qType === 'how')) total += 0.45;
      if (isGuide) total += 0.35;
      if (qa.category === 'truthful') total += 0.2;
      if (total < minScore) continue;
      candidates.push({
        ...qa,
        myth,
        mythWithheld: Boolean(qa.myth && !myth),
        score: total,
        matchedCount: matched,
        matchedStems: stemCount,
        vsaCos: cos === null ? null : Math.round(cos * 1000) / 1000,
      });
    }

    candidates.sort((a, b) => b.score - a.score);
    return candidates.slice(0, limit);
  }

  /**
   * Definition-first retrieval for a question kind: walks the `salience.rule kind=prefer` source
   * specs in preference order and returns the first `{ entity, attr, val }` a known entity carries.
   * The world family in the spec filters on the entity's shard prefixes, so the same data works
   * for any newly added knowledge world.
   */
  definitionFor(ent, qKind) {
    if (!ent) return null;
    for (const { world, attrs } of this.salience.definitionSources(qKind)) {
      const worldPrefix = `${world}/`;
      const inWorld = [...ent.shards].some((s) => s === world || s.startsWith(worldPrefix))
        || [...ent.types].some((t) => t === world || t.startsWith(`${world}.`));
      if (!inWorld) continue;
      for (const attr of attrs) {
        const val = this.getAttr(ent, attr)[0];
        if (val && String(val).trim()) return { entity: ent.displayName, attr, val: String(val).trim() };
      }
    }
    return null;
  }

  _registerEntityAlias(alias, canonical) {
    const k = String(alias ?? '').trim().toLowerCase();
    const c = String(canonical ?? '').trim();
    if (!k || !c) return;
    if (k.length < 3 && k !== 'uk') return;
    if (!this.entityAliases.has(k)) this.entityAliases.set(k, c);
  }

  _ingestEntityAliasWire(w) {
    if (w.type !== 'core.word') return;
    const ofSlot = attrFirst(w, 'of', '');
    const target = attrFirst(w, 'means', '');
    if (!ofSlot.endsWith('.name') || !target) return;
    const safeShort = new Set(['dna', 'rna', 'www', 'gps', 'cpu', 'gpu', 'led']);
    for (const t of attrValues(w, 'text')) {
      const clean = String(t ?? '').trim();
      if (ofSlot === 'k.culture.item.name' && !clean.includes(' ') && clean.length <= 3 && !safeShort.has(clean.toLowerCase())) {
        continue;
      }
      this._registerEntityAlias(clean, target);
    }
  }

  _addLexicalEntry(phrase, entry) {
    const clean = String(phrase ?? '').trim().toLowerCase();
    if (!clean) return;
    const wc = clean.split(' ').length;
    this.maxLexicalNgram = Math.max(this.maxLexicalNgram, wc);
    if (!this.lexicalMap.has(clean)) this.lexicalMap.set(clean, []);
    const bucket = this.lexicalMap.get(clean);
    if (!bucket.some((x) => x.kind === entry.kind && x.value === entry.value)) {
      bucket.push(entry);
      bucket.sort((a, b) => b.priority - a.priority);
    }
  }

  _ingestLexicalWire(w) {
    const means = attrFirst(w, 'means', '');
    const texts = attrValues(w, 'text');
    if (!means || !texts.length) return;

    let kind = null;
    let value = null;
    let priority = 1;

    if (means.startsWith('s2a.intent.')) {
      kind = 'intent';
      value = means.slice('s2a.intent.'.length);
      priority = 3;
    } else if (means.startsWith('s2a.relation.')) {
      // An ordering relation the user states ("before", "after"); the solvers apply the
      // arithmetic, the vocabulary stays here.
      kind = 'relation';
      value = means.slice('s2a.relation.'.length);
      priority = 3;
    } else if (means.startsWith('s2a.claim.')) {
      kind = 'claim';
      value = means.slice('s2a.claim.'.length);
      priority = 3;
    } else if (means.startsWith('s2a.role.')) {
      kind = means.slice('s2a.role.'.length);
      value = kind;
      priority = 3;
    } else if (means.startsWith('s2a.slot.')) {
      kind = 'slot';
      value = means.slice('s2a.slot.'.length);
      priority = 2;
    } else if (means.startsWith('k.')) {
      const parts = means.split('.');
      if (parts.length !== 4) return;
      const slot = parts[3];
      if (SKIP_K_SLOTS.has(slot)) return;
      kind = 'slot';
      value = slot;
      priority = 1;
    } else {
      return;
    }

    for (const t of texts) {
      const clean = t.trim().toLowerCase();
      if (!clean) continue;
      if (priority === 1 && !clean.includes(' ') && GENERIC_SINGLE_CUES.has(clean)) continue;
      this._addLexicalEntry(clean, { kind, value, means, priority });
    }
  }

  lookupLexical(phraseOrWord) {
    const clean = String(phraseOrWord ?? '').trim().toLowerCase();
    if (!clean) return [];
    const exact = this.lexicalMap.get(clean);
    if (exact?.length) return exact;
    if (!clean.includes(' ')) {
      const nounLem = lemmatizeNoun(clean);
      const verbLem = lemmatizeVerbFromNoun(clean);
      for (const alt of [nounLem, verbLem, nounLem.endsWith('s') ? '' : `${nounLem}s`]) {
        if (alt && this.lexicalMap.has(alt)) return this.lexicalMap.get(alt);
      }
    }
    return [];
  }

  isProperEntityName(word) {
    const clean = String(word ?? '').trim();
    if (!clean) return false;
    const ent = this.entities.get(clean.toLowerCase());
    return Boolean(ent && isUpperInitial(ent.displayName));
  }

  /**
   * Is `word` a verb form according to the lexical world (a `k.words.sense pos=verb` lemma)?
   * Handles the regular inflections the WordNet shards use (3rd-person -s/-es, -ing, -ed) by
   * testing the stripped stem against the indexed verb lemmas. Generic word-class lookup: the
   * vocabulary stays in the data world, no verb list lives in code.
   */
  isVerbForm(word) {
    const raw = String(word ?? '').trim().toLowerCase();
    if (!raw) return false;
    if (this.verbLemmas.has(raw)) return true;
    const stems = [];
    if (raw.endsWith('ies') && raw.length > 4) stems.push(`${raw.slice(0, -3)}y`);
    if (raw.endsWith('es') && raw.length > 3) stems.push(raw.slice(0, -2));
    if (raw.endsWith('s') && raw.length > 3 && !raw.endsWith('ss')) stems.push(raw.slice(0, -1));
    if (raw.endsWith('ing') && raw.length > 5) {
      stems.push(raw.slice(0, -3), `${raw.slice(0, -3)}e`);
    }
    if (raw.endsWith('ed') && raw.length > 4) {
      stems.push(raw.slice(0, -2), raw.slice(0, -1));
    }
    return stems.some((s) => s && this.verbLemmas.has(s));
  }

  /**
   * The subject domains this catalog actually holds, counted from its own entity scan: the
   * `domain=` a knowledge item declares (`knowledge/knowledge/culture/*.sop`) and, for an item that
   * declares none, the world its shard belongs to (`k.animals`, `k.geo`, `practical`, ...). Sorted
   * by how much the catalog holds. Nothing lists domains here, so a new knowledge world or domain
   * folder changes the answer with zero code changes.
   */
  heldDomains() {
    const counts = new Map();
    for (const ent of this.entities.values()) {
      // A word sense and an action are lexical entries, not subjects a user can ask about, so the
      // census counts only the entities that carry encyclopedic world knowledge.
      if (LEXICAL_TYPES.some((type) => ent.types.has(type))) continue;
      const labels = new Set();
      const declared = String(ent.cultureDomain ?? '').trim();
      if (declared) labels.add(domainLabel(declared));
      else {
        for (const shard of ent.shards) {
          const world = String(shard).split('/')[0];
          if (world) labels.add(domainLabel(world));
        }
      }
      for (const label of labels) counts.set(label, (counts.get(label) || 0) + 1);
    }
    return [...counts.entries()]
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count || a.domain.localeCompare(b.domain));
  }

  /**
   * The closest names the catalog holds to `word` — a spelling variant, a cross-lingual form
   * ("Traian" for "Trajan"), a typo. Closeness is edit distance plus a shared prefix, computed over
   * the entity names themselves; the suggestion is only as good as the knowledge behind it.
   */
  nearestNames(word, limit = 3) {
    const query = String(word ?? '').trim().toLowerCase();
    if (query.length < 3) return [];
    const scored = [];
    for (const ent of this.entities.values()) {
      if ((ent.maxSalience ?? 50) < 60) continue;
      const key = ent.key;
      if (key === query) continue;
      const dist = editDistance(query, key);
      const prefix = sharedPrefix(query, key);
      if (dist > 2 && prefix < 3) continue;
      scored.push({ name: ent.displayName, score: dist + Math.abs(key.length - query.length) * 0.25 - prefix * 0.4 });
    }
    scored.sort((a, b) => a.score - b.score);
    const out = [];
    for (const s of scored) {
      if (!out.includes(s.name)) out.push(s.name);
      if (out.length >= limit) break;
    }
    return out;
  }

  /**
   * The catalog's name for a spelling/cross-lingual variant of `word` ("Traian" -> "Trajan"),
   * or null. Deliberately strict — a two-character difference at most, and a two-letter shared
   * opening — so it resolves a variant without turning every unknown word into a mis-identified
   * fact ("Traian" is Trajan; "Traian" is NOT Taiwan, which only shares its first letter).
   *
   * Entities are hydrated lazily, so the hydrated ones are not the whole catalog: when none of them
   * is close enough, the store's token index supplies the candidate spellings ("venuss" -> "venus")
   * and the winner is hydrated before it is named.
   */
  variantOf(word) {
    const query = String(word ?? '').trim().toLowerCase();
    if (query.length < 4) return null;
    const close = (key) => key !== query
      && Math.abs(key.length - query.length) <= 2
      && editDistance(query, key) <= 2
      && sharedPrefix(query, key) >= 2;
    // Only a named entity can stand in for a misspelled name: an ordinary word one edit away from
    // it ("traian" vs "train") is vocabulary, not a variant, and resolves nothing.
    const named = (ent) => {
      const first = String(ent.displayName ?? '').charAt(0);
      return Boolean(first) && first !== first.toLowerCase();
    };
    for (const ent of this.entities.values()) {
      if ((ent.maxSalience ?? 50) < 60 || !named(ent)) continue;
      if (close(ent.key)) return ent.displayName;
    }
    const prefix = query.slice(0, Math.max(3, query.length - 2));
    const candidates = this.store.tokensWithPrefix?.(prefix, 128) || [];
    let bestKey = null;
    let bestScore = Infinity;
    for (const token of candidates) {
      if (!close(token)) continue;
      const score = editDistance(query, token);
      if (score < bestScore) {
        bestScore = score;
        bestKey = token;
      }
    }
    if (!bestKey) return null;
    const ent = this.lookup(bestKey);
    if (!ent || (ent.maxSalience ?? 50) < 60 || !named(ent)) return null;
    return ent.displayName;
  }

  _ingestLocalOrFactWire(w, shardLabel) {
    if (!w) return;
    if (w.type === 'core.word') {
      if (attrFirst(w, 'of', '').endsWith('.name')) this._ingestEntityAliasWire(w);
      else this._ingestLexicalWire(w);
    } else if (w.type === 'topic.bridge') {
      const word = attrValues(w, 'word')[0]?.toLowerCase();
      const shards = attrValues(w, 'shard');
      if (word && shards.length) {
        if (!this.topicBridges.has(word)) this.topicBridges.set(word, new Set());
        for (const s of shards) this.topicBridges.get(word).add(s);
      }
    } else if (w.type === 'agent.pref') {
      this._ingestPrefWire(w);
    } else if (w.type === 'bridge.rule') {
      this.customBridges.push(w);
    } else if (w.type === 'topic.seed') {
      this.topicSeeds.push(w);
    } else if (w.type === 'bridge.assoc') {
      this.bridgeAssocs.push(w);
    } else if (w.type === 'bridge.insight') {
      this.bridgeInsights.push(w);
    } else if (w.type === 'k.wsd.sense') {
      this._ingestWsdWire(w, shardLabel);
    } else if (!w.type.startsWith('core.') && !w.type.startsWith('dt.') && !w.type.startsWith('w.chat.')) {
      this._ingestFactWire(w, shardLabel);
    }
  }

  /**
   * Strictly validate a runtime `agent.pref` wire against `schemas/w.s2a.pref.schema.sop`
   * (closed type, so unknown non-`pref.` keys are rejected) and index it in the preference store.
   * `this.agentPrefs` mirrors `prefs.all()` for backwards compatibility.
   */
  _ingestPrefWire(w) {
    const check = this.prefs.validator?.validate([w], { strictUnknownTypes: true });
    if (check && !check.ok) {
      throw new Error(`Invalid agent.pref wire @${w.id}: ${JSON.stringify(check.violations.slice(0, 5))}`);
    }
    this.prefs.ingestWire(w);
    this.agentPrefs = this.prefs.all();
    return true;
  }

  _ingestWsdWire(w, shardLabel) {
    const word = attrFirst(w, 'word', '').trim().toLowerCase();
    const canonical = attrFirst(w, 'canonical', '').trim();
    const domain = attrFirst(w, 'domain', '').trim().toLowerCase();
    const summary = attrFirst(w, 'summary', '').trim();
    const detailFact = attrFirst(w, 'detail_fact', '').trim();
    const cues = new Set(attrValues(w, 'cue').map((c) => c.trim().toLowerCase()).filter(Boolean));
    if (!word || !canonical) return;

    if (!this.wsdByWord.has(word)) this.wsdByWord.set(word, []);
    const list = this.wsdByWord.get(word);
    if (!list.some((x) => x.canonical === canonical)) {
      list.push({ word, canonical, domain, cues, summary, detailFact, shardId: shardLabel, wireId: w.id });
    }

    const cKey = canonical.toLowerCase();
    let ent = this.entities.get(cKey);
    if (!ent) {
      ent = {
        key: cKey,
        displayName: canonical,
        types: new Set(['k.wsd.sense']),
        attrs: new Map(),
        shards: new Set([shardLabel]),
        maxSalience: 96,
        cultureDomain: domain,
      };
      this.entities.set(cKey, ent);
    } else {
      ent.types.add('k.wsd.sense');
      ent.shards.add(shardLabel);
    }
    const pushAttr = (k, val) => {
      if (!val) return;
      if (!ent.attrs.has(k)) ent.attrs.set(k, []);
      const b = ent.attrs.get(k);
      if (!b.some((x) => x.val === val)) b.push({ val, shard: shardLabel, wireId: w.id, type: 'k.wsd.sense' });
    };
    if (summary && !ent.attrs.has('summary')) pushAttr('summary', summary);
    if (summary && !ent.attrs.has('lead_fact')) pushAttr('lead_fact', `${canonical} is a ${summary}`);
    if (detailFact && !ent.attrs.has('detail_fact')) pushAttr('detail_fact', detailFact);
  }

  getWsdCandidates(rawWord) {
    const k = String(rawWord ?? '').trim().toLowerCase();
    return this.wsdByWord.get(k) || this.wsdByWord.get(lemmatizeNoun(k)) || [];
  }

  disambiguateWord(rawWord, contextTokens = [], forcedSenseOrCue = null) {
    const senses = this.getWsdCandidates(rawWord);
    if (!senses.length) return null;

    if (forcedSenseOrCue) {
      const fLow = String(forcedSenseOrCue).trim().toLowerCase();
      const matched = senses.find((s) =>
        s.canonical.toLowerCase() === fLow
        || s.domain === fLow
        || s.cues.has(fLow)
        || s.canonical.toLowerCase().includes(fLow));
      if (matched) {
        return { word: matched.word, canonical: matched.canonical, domain: matched.domain, hits: 10, ambiguous: false, forced: true };
      }
    }

    const ctxSet = new Set();
    for (const t of contextTokens) {
      const low = String(t ?? '').trim().toLowerCase();
      if (!low) continue;
      ctxSet.add(low);
      ctxSet.add(lemmatizeNoun(low));
      ctxSet.add(lemmatizeVerbFromNoun(low));
    }

    const ranked = senses.map((s) => {
      let hits = 0;
      for (const tok of ctxSet) {
        if (s.cues.has(tok)) hits += 1;
      }
      return { sense: s, hits };
    }).sort((a, b) => b.hits - a.hits);

    const best = ranked[0];
    const second = ranked[1];
    if (best && best.hits >= 1 && (!second || best.hits > second.hits)) {
      return { word: best.sense.word, canonical: best.sense.canonical, domain: best.sense.domain, hits: best.hits, ambiguous: false };
    }
    return { word: senses[0].word, canonical: null, domain: null, hits: 0, ambiguous: true, candidates: senses.map((s) => s.canonical) };
  }

  loadSopFile(filePath, shardLabel = filePath) {
    if (!existsSync(filePath)) return;
    const wires = parseSop(readFileSync(filePath, 'utf8'));
    for (const w of wires) this._ingestLocalOrFactWire(w, shardLabel);
  }

  loadExternalSopText(sopText, label = 'external') {
    const count = this.store.appendExternalSop(sopText, label);
    const wires = parseSop(sopText);
    for (const w of wires) this._ingestLocalOrFactWire(w, label);
    return count;
  }

  _isSemanticShard(shardId) {
    if (IGNORED_SHARDS.has(shardId)) return false;
    if (shardId.includes('/shards/frequency-') || shardId.includes('/shards/given-names-')) return false;
    if (shardId.startsWith('k.attributes/shards/same-') || shardId.startsWith('k.attributes/shards/drawn-')) return false;
    return this.worldPrefixes.some((p) => shardId.startsWith(p));
  }

  loadShard(shardId) {
    const clean = shardId.endsWith('.sop') ? shardId.slice(0, -4) : shardId;
    if (this.loadedShards.has(clean)) return false;
    this.loadedShards.add(clean);

    let recs = this.store.getByShard(clean);
    if (!recs.length) {
      // Fallback: if external directory was not indexed during store.open(), read direct shard path
      const filePath = join(this.knowledgeDir, `${clean}.sop`);
      if (!existsSync(filePath)) return false;
      const wires = parseSop(readFileSync(filePath, 'utf8'));
      for (const w of wires) {
        if (w.type === 'core.word') this._ingestEntityAliasWire(w);
        else this._ingestFactWire(w, clean);
      }
      return true;
    }

    for (const rec of recs) {
      const w = rec.wire;
      if (w.type === 'core.word') this._ingestEntityAliasWire(w);
      else this._ingestFactWire(w, clean);
    }
    return true;
  }

  ensureWordLoaded(word) {
    const raw = String(word ?? '').trim().toLowerCase();
    const lemma = lemmatizeNoun(raw);
    const aliasTarget = this.entityAliases.get(raw) || this.entityAliases.get(lemma);
    const candidates = new Set([raw, lemma, aliasTarget ? aliasTarget.toLowerCase() : '']);
    const loaded = [];

    for (const token of candidates) {
      if (!token) continue;
      const bridgeShards = this.topicBridges.get(token);
      if (bridgeShards) {
        for (const s of bridgeShards) {
          if (this.loadShard(s)) loaded.push(s);
        }
      }
      const storeShards = this.store.getShardsForToken(token);
      for (const s of storeShards) {
        if (this._isSemanticShard(s) && this.loadShard(s)) loaded.push(s);
      }
    }
    return loaded;
  }

  countTokenFrequency(token) {
    return this.store.countByToken(token);
  }

  searchTextFts(queryText, limit = 15) {
    if (typeof this.store.searchFts === 'function') {
      return this.store.searchFts(queryText, limit);
    }
    const toks = String(queryText ?? '').toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
    const seen = new Set();
    const out = [];
    for (const tok of toks) {
      for (const rec of this.store.searchByToken(tok, limit)) {
        if (!seen.has(rec.seq)) {
          seen.add(rec.seq);
          out.push(rec);
        }
      }
    }
    return out.slice(0, limit);
  }

  _ingestFactWire(w, shardLabel) {
    if (!w) return;
    this.rawWires.push({ wire: w, shard: shardLabel });
    if (w.type === 'k.kinds.parent') {
      const name = attrFirst(w, 'name', '').trim();
      const parentVal = attrFirst(w, 'is_a', '').trim();
      const dim = attrFirst(w, 'dimension', 'kind');
      if (!name || !parentVal || !['kind', 'diet', 'origin'].includes(dim)) return;
      const key = name.toLowerCase();
      let ent = this.entities.get(key);
      if (!ent) {
        ent = { key, displayName: name, types: new Set(), attrs: new Map(), shards: new Set(), maxSalience: 65, cultureDomain: '' };
        this.entities.set(key, ent);
      }
      ent.types.add(w.type);
      ent.shards.add(shardLabel);
      const attrName = dim === 'diet' ? 'diet' : 'is_a';
      if (!ent.attrs.has(attrName)) ent.attrs.set(attrName, []);
      const b = ent.attrs.get(attrName);
      if (!b.some((x) => x.val === parentVal)) b.push({ val: parentVal, shard: shardLabel, wireId: w.id, type: w.type });
      return;
    }
    const isWordSense = w.type === 'k.words.sense';
    if (isWordSense && attrFirst(w, 'pos') === 'verb') {
      for (const word of attrValues(w, 'word')) {
        const lemma = String(word ?? '').trim().toLowerCase();
        if (lemma) this.verbLemmas.add(lemma);
      }
    }
    if (isWordSense && (attrFirst(w, 'pos') !== 'noun' || attrFirst(w, 'n') !== '1')) return;

    const rawNames = isWordSense ? attrValues(w, 'word') : attrValues(w, 'name');
    if (!rawNames.length) return;

    if (w.type === 'k.geo.country') {
      const canonical = rawNames[0];
      for (const code of attrValues(w, 'code')) this._registerEntityAlias(code, canonical);
      for (const formal of attrValues(w, 'formal')) this._registerEntityAlias(formal, canonical);
    }

    const incomingSal = typeSalience(w.type);

    for (const rawDisplayName of rawNames) {
      const displayName = (isWordSense && !this.entities.has(rawDisplayName.toLowerCase()) && this.entityAliases.get(rawDisplayName.toLowerCase())) || rawDisplayName;
      const key = displayName.toLowerCase();
      let ent = this.entities.get(key);
      if (!ent) {
        ent = { key, displayName, types: new Set(), attrs: new Map(), shards: new Set(), maxSalience: incomingSal, cultureDomain: attrFirst(w, 'domain', '') };
        this.entities.set(key, ent);
      } else {
        const curSal = ent.maxSalience ?? 50;
        if (curSal >= 90 && incomingSal <= 50) continue;
        // Prevent biological animal traits (e.g. Python snake) from colliding onto tech/inventions (Python language)
        if (ent.types.has('k.culture.item') && w.type === 'k.animals.animal' && ent.cultureDomain && ent.cultureDomain !== 'nature-everyday') continue;
        if (w.type === 'k.culture.item' && ent.types.has('k.animals.animal') && attrFirst(w, 'domain', '') !== 'nature-everyday') {
          ent.types.clear();
          ent.attrs.clear();
          ent.shards.clear();
          ent.displayName = displayName;
          ent.maxSalience = incomingSal;
          ent.cultureDomain = attrFirst(w, 'domain', '');
        } else if (incomingSal >= 90 && curSal <= 50) {
          ent.types.clear();
          ent.attrs.clear();
          ent.shards.clear();
          ent.displayName = displayName;
          ent.maxSalience = incomingSal;
        } else if (incomingSal > curSal) {
          ent.maxSalience = incomingSal;
        }
      }
      if (isUpperInitial(displayName) && isLowerInitial(ent.displayName)) {
        ent.displayName = displayName;
      }
      ent.types.add(w.type);
      ent.shards.add(shardLabel);

      for (const attrKey of Object.keys(w.attrs || {})) {
        if (META_ATTRS.has(attrKey) || attrKey.startsWith('core.')) continue;
        if (isWordSense && !K_WORDS_DEFINITION_KEYS.has(attrKey)) continue;
        // Skip noisy demographic usage tag `age=adult` attached to inanimate food/everyday objects in k.attributes
        if (attrKey === 'age' && w.type !== 'k.animals.animal' && w.type !== 'k.people.person') continue;

        const vals = attrValues(w, attrKey);
        if (!vals.length) continue;
        if (!ent.attrs.has(attrKey)) ent.attrs.set(attrKey, []);
        const bucket = ent.attrs.get(attrKey);
        for (const val of vals) {
          if (!bucket.some((x) => x.val === val)) {
            bucket.push({ val, shard: shardLabel, wireId: w.id, type: w.type });
          }
        }
      }
    }
  }

  lookup(nameOrLemma) {
    let raw = String(nameOrLemma ?? '').trim().toLowerCase();
    if (raw.startsWith('the ')) raw = raw.slice(4).trim();
    if (!raw) return null;

    this.ensureWordLoaded(raw);
    const directEnt = this.entities.get(raw) || null;

    let aliasEnt = null;
    const exactAlias = this.entityAliases.get(raw);
    if (exactAlias) {
      const aKey = exactAlias.toLowerCase();
      this.ensureWordLoaded(aKey);
      aliasEnt = this.entities.get(aKey) || null;
    }

    if (directEnt && aliasEnt) {
      if ((directEnt.maxSalience ?? 50) >= 75 && (aliasEnt.maxSalience ?? 50) < 100) return directEnt;
      return (aliasEnt.maxSalience ?? 50) > (directEnt.maxSalience ?? 50) ? aliasEnt : directEnt;
    }
    if (aliasEnt) return aliasEnt;
    if (directEnt) return directEnt;

    const lemma = lemmatizeNoun(raw);
    if (lemma && lemma !== raw) {
      this.ensureWordLoaded(lemma);
      if (this.entities.has(lemma)) return this.entities.get(lemma);
    }
    return null;
  }

  allEntities() {
    return [...this.entities.values()];
  }

  queryEntities(predicate) {
    const res = [];
    for (const ent of this.entities.values()) {
      if (predicate(ent)) res.push(ent);
    }
    return res;
  }

  getAttr(ent, key) {
    if (!ent) return [];
    return (ent.attrs.get(key) || []).map((x) => x.val);
  }

  scoreFactInterest(ent, key, entry) {
    let score = 1.0;
    if (key === 'cannot') score += 4.5;
    if (key === 'colour_why' || key === 'about' || key === 'causal_fact') score += 4.2;
    if (key === 'lead_fact' || key === 'summary' || key === 'gloss') score += 3.5;
    if (key === 'detail_fact' || key === 'notable_work' || key === 'effect' || key === 'cause') score += 3.1;
    if (key === 'can' && ['glow', 'talk', 'sing', 'echolocate'].includes(entry.val)) score += 3.2;
    if (key === 'day_hours_about' || key === 'orbit_days_about' || key === 'rings' || key === 'moons' || key === 'moons_about') score += 2.6;
    if (key === 'creator' || key === 'era' || key === 'influenced_by' || key === 'instance_of') score += 2.4;
    if (key === 'relative' || key === 'chord' || key === 'quality') score += 2.2;
    if (key === 'capital') score += 2.6;
    if (key === 'neighbour' || key === 'landlocked') score += 2.0;
    if (key === 'eats' || key === 'sound' || key === 'baby' || key === 'group' || key === 'used_for' || key === 'language') score += 1.8;
    if (key === 'habitat' || key === 'covering' || key === 'made_of' || key === 'has' || key === 'field' || key === 'year') score += 1.4;
    if (key === 'at' || key === 'kind_of') score -= 0.6;
    if (entry.shard?.startsWith('k.commonsense/shards/derived')) score -= 0.4;
    return Math.max(0.2, score);
  }

  close() {
    if (this.ownStore && this.store) this.store.close();
  }
}

function lemmatizeVerbFromNoun(w) {
  if (w.endsWith('s') && w.length > 3) return w.slice(0, -1);
  return w;
}
