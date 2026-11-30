import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';
import { lemmatizeNoun, lemmatizeVerb, STOP_WORDS } from './lemmatize.mjs';

function isUpperInitial(str) {
  const code = String(str ?? '').charCodeAt(0);
  return code >= 65 && code <= 90;
}

function isLowerInitial(str) {
  const code = String(str ?? '').charCodeAt(0);
  return code >= 97 && code <= 122;
}

const DEFAULT_KNOWLEDGE_DIR = fileURLToPath(
  new URL('../../../sop-knowledge-worlds/docs/worlds', import.meta.url),
);

const LEXICAL_WORLD_NAMES = [
  'k.animals',
  'k.geo',
  'k.space',
  'k.food',
  'k.attributes',
  'k.commonsense',
  'k.parts',
  'k.music',
];

const SKIP_K_SLOTS = new Set([
  'name', 'thing', 'drawing', 'in', 'at', 'kind', 'class', 'do', 'can', 'cannot',
  'has', 'does', 'about', 'where', 'called', 'colour_why', 'code', 'code2', 'formal',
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

const ALLOWED_WORLD_PREFIXES = [
  'k.animals/',
  'k.space/',
  'k.geo/',
  'k.food/',
  'k.music/',
  'k.people/',
  'k.attributes/',
  'k.parts/',
  'k.scenes/',
  'k.commonsense/',
  'k.colours/',
  'k.shapes/',
  'k.feelings/',
  'k.actions/',
];

const IGNORED_SHARDS = new Set([
  'k.animals/shards/words',
  'k.space/shards/words',
  'k.geo/shards/words',
  'k.geo/shards/aliases',
  'k.food/shards/words',
  'k.music/shards/words',
  'k.people/shards/words',
]);

const META_ATTRS = new Set([
  'name', 'core.source', 'named', 'derived', 'drawing', 'code', 'wikidata',
  'lat', 'lon', 'west', 'south', 'east', 'north', 'formal', 'independent',
  'thing', 'sense',
]);

/**
 * Lazy loader & semantic index over sop-knowledge-worlds + local sop-to-action world circuits.
 * Merges multi-shard facts for the same entity name and scores fact interestingness.
 */
export class KnowledgeCatalog {
  constructor({ knowledgeDir = process.env.SOP_KNOWLEDGE_DIR || DEFAULT_KNOWLEDGE_DIR, localWorlds = [] } = {}) {
    this.knowledgeDir = resolve(knowledgeDir);
    this.vocabPath = join(this.knowledgeDir, 'vocab.json');
    this.vocab = existsSync(this.vocabPath) ? JSON.parse(readFileSync(this.vocabPath, 'utf8')) : {};
    this.loadedShards = new Set();
    this.entities = new Map(); // lowerKey -> { key, displayName, types: Set, attrs: Map<attr, Array<{ val, shard, wireId, type }>> }
    this.rawWires = [];
    this.topicBridges = new Map(); // word -> Set<shardPath>
    this.lexicalMap = new Map(); // lowerPhraseOrWord -> Array<{ kind, value, means, priority }>
    this.maxLexicalNgram = 1;
    this.agentPrefs = {};
    this.customBridges = [];
    this.topicSeeds = [];
    this.bridgeAssocs = [];
    this.bridgeInsights = [];

    this._loadLexicalWorlds();
    for (const filePath of localWorlds) this.loadSopFile(filePath, `local:${filePath}`);
  }

  _loadLexicalWorlds() {
    for (const worldName of LEXICAL_WORLD_NAMES) {
      const filePath = join(this.knowledgeDir, worldName, 'shards', 'words.sop');
      if (!existsSync(filePath)) continue;
      const wires = parseSop(readFileSync(filePath, 'utf8'));
      for (const w of wires) {
        if (w.type === 'core.word') this._ingestLexicalWire(w);
      }
    }
  }

  _addLexicalEntry(phrase, entry) {
    const clean = String(phrase ?? '').trim().toLowerCase();
    if (!clean) return;
    const wc = clean.split(' ').length;
    if (wc > this.maxLexicalNgram) this.maxLexicalNgram = Math.min(4, wc);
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
    } else if (means.startsWith('s2a.claim.')) {
      kind = 'claim';
      value = means.slice('s2a.claim.'.length);
      priority = 3;
    } else if (means.startsWith('s2a.role.')) {
      kind = means.slice('s2a.role.'.length); // 'self' | 'anaphor'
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

  /** Lookup lexical cues (1..4-gram phrase or lemmatized token) from core.word wires. */
  lookupLexical(phraseOrWord) {
    const clean = String(phraseOrWord ?? '').trim().toLowerCase();
    if (!clean) return [];
    const exact = this.lexicalMap.get(clean);
    if (exact?.length) return exact;
    if (!clean.includes(' ')) {
      const nounLem = lemmatizeNoun(clean);
      const verbLem = lemmatizeVerb(clean);
      for (const alt of [nounLem, verbLem, nounLem.endsWith('s') ? '' : `${nounLem}s`]) {
        if (alt && this.lexicalMap.has(alt)) return this.lexicalMap.get(alt);
      }
    }
    return [];
  }

  /** True if an entity is stored with a capitalized proper display name (e.g., Mars, Romania). */
  isProperEntityName(word) {
    const clean = String(word ?? '').trim();
    if (!clean) return false;
    const ent = this.entities.get(clean.toLowerCase());
    return Boolean(ent && isUpperInitial(ent.displayName));
  }

  /** Load a local .sop file containing topic.bridge, agent.pref, core.word, or external knowledge facts. */
  loadSopFile(filePath, shardLabel = filePath) {
    if (!existsSync(filePath)) return;
    const wires = parseSop(readFileSync(filePath, 'utf8'));
    for (const w of wires) {
      if (w.type === 'core.word') {
        this._ingestLexicalWire(w);
      } else if (w.type === 'topic.bridge') {
        const word = attrValues(w, 'word')[0]?.toLowerCase();
        const shards = attrValues(w, 'shard');
        if (word && shards.length) {
          if (!this.topicBridges.has(word)) this.topicBridges.set(word, new Set());
          for (const s of shards) this.topicBridges.get(word).add(s);
        }
      } else if (w.type === 'agent.pref') {
        for (const [k] of Object.entries(w.attrs)) {
          this.agentPrefs[k] = attrValues(w, k);
        }
      } else if (w.type === 'bridge.rule') {
        this.customBridges.push(w);
      } else if (w.type === 'topic.seed') {
        this.topicSeeds.push(w);
      } else if (w.type === 'bridge.assoc') {
        this.bridgeAssocs.push(w);
      } else if (w.type === 'bridge.insight') {
        this.bridgeInsights.push(w);
      } else if (!w.type.startsWith('core.') && !w.type.startsWith('dt.') && !w.type.startsWith('w.chat.')) {
        this._ingestFactWire(w, shardLabel);
      }
    }
  }

  loadExternalSopText(sopText, label = 'external') {
    const wires = parseSop(sopText);
    for (const w of wires) this._ingestFactWire(w, label);
    return wires.length;
  }

  _isSemanticShard(shardId) {
    if (IGNORED_SHARDS.has(shardId)) return false;
    if (shardId.includes('/shards/frequency-') || shardId.includes('/shards/given-names-')) return false;
    if (shardId.startsWith('k.attributes/shards/same-') || shardId.startsWith('k.attributes/shards/drawn-')) return false;
    return ALLOWED_WORLD_PREFIXES.some((p) => shardId.startsWith(p));
  }

  loadShard(shardId) {
    const clean = shardId.endsWith('.sop') ? shardId.slice(0, -4) : shardId;
    if (this.loadedShards.has(clean)) return false;
    const filePath = join(this.knowledgeDir, `${clean}.sop`);
    this.loadedShards.add(clean);
    if (!existsSync(filePath)) return false;
    const wires = parseSop(readFileSync(filePath, 'utf8'));
    for (const w of wires) this._ingestFactWire(w, clean);
    return true;
  }

  ensureWordLoaded(word) {
    const raw = String(word ?? '').trim().toLowerCase();
    const lemma = lemmatizeNoun(raw);
    const candidates = new Set([raw, lemma]);
    const loaded = [];

    for (const token of candidates) {
      if (!token) continue;
      const bridgeShards = this.topicBridges.get(token);
      if (bridgeShards) {
        for (const s of bridgeShards) {
          if (this.loadShard(s)) loaded.push(s);
        }
      }
      const vocabShards = this.vocab[token];
      if (Array.isArray(vocabShards)) {
        for (const s of vocabShards) {
          if (this._isSemanticShard(s) && this.loadShard(s)) loaded.push(s);
        }
      }
    }
    return loaded;
  }

  _ingestFactWire(w, shardLabel) {
    this.rawWires.push({ wire: w, shard: shardLabel });
    const names = attrValues(w, 'name');
    if (!names.length) return;

    for (const displayName of names) {
      const key = displayName.toLowerCase();
      let ent = this.entities.get(key);
      if (!ent) {
        ent = { key, displayName, types: new Set(), attrs: new Map(), shards: new Set() };
        this.entities.set(key, ent);
      }
      if (isUpperInitial(displayName) && isLowerInitial(ent.displayName)) {
        ent.displayName = displayName;
      }
      ent.types.add(w.type);
      ent.shards.add(shardLabel);

      for (const attrKey of Object.keys(w.attrs || {})) {
        if (META_ATTRS.has(attrKey) || attrKey.startsWith('core.')) continue;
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
    const raw = String(nameOrLemma ?? '').trim().toLowerCase();
    if (!raw) return null;
    this.ensureWordLoaded(raw);
    return this.entities.get(raw) || this.entities.get(lemmatizeNoun(raw)) || null;
  }

  allEntities() {
    return [...this.entities.values()];
  }

  /** Return all loaded entities sharing a type or matching a predicate. */
  queryEntities(predicate) {
    const res = [];
    for (const ent of this.entities.values()) {
      if (predicate(ent)) res.push(ent);
    }
    return res;
  }

  /** Get plain list of values for an attribute on an entity. */
  getAttr(ent, key) {
    if (!ent) return [];
    return (ent.attrs.get(key) || []).map((x) => x.val);
  }

  /** Score how interesting/non-obvious a (entity, key, val) fact is (inspired by k.interest). */
  scoreFactInterest(ent, key, entry) {
    let score = 1.0;
    if (key === 'cannot') score += 4.5;
    if (key === 'colour_why' || key === 'about') score += 4.0;
    if (key === 'can' && ['glow', 'talk', 'sing', 'echolocate'].includes(entry.val)) score += 3.2;
    if (key === 'day_hours_about' || key === 'orbit_days_about' || key === 'rings' || key === 'moons' || key === 'moons_about') score += 2.6;
    if (key === 'relative' || key === 'chord' || key === 'quality') score += 2.2;
    if (key === 'neighbour' || key === 'landlocked' || key === 'capital') score += 2.0;
    if (key === 'eats' || key === 'sound' || key === 'baby' || key === 'group' || key === 'used_for') score += 1.8;
    if (key === 'habitat' || key === 'covering' || key === 'made_of' || key === 'has') score += 1.4;
    if (key === 'at' || key === 'kind_of') score -= 0.6;
    if (entry.shard?.startsWith('k.commonsense/shards/derived')) score -= 0.4;
    return Math.max(0.2, score);
  }
}
