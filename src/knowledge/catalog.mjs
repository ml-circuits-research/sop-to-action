import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { attrValues, parseSop } from '../core/sop.mjs';
import { lemmatizeNoun } from './lemmatize.mjs';

const DEFAULT_KNOWLEDGE_DIR = fileURLToPath(
  new URL('../../../sop-knowledge-worlds/docs/worlds', import.meta.url),
);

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
    this.agentPrefs = {};
    this.customBridges = [];

    for (const filePath of localWorlds) this.loadSopFile(filePath, `local:${filePath}`);
  }

  /** Load a local .sop file containing topic.bridge, agent.pref, or external knowledge facts. */
  loadSopFile(filePath, shardLabel = filePath) {
    if (!existsSync(filePath)) return;
    const wires = parseSop(readFileSync(filePath, 'utf8'));
    for (const w of wires) {
      if (w.type === 'topic.bridge') {
        const word = attrValues(w, 'word')[0]?.toLowerCase();
        const shards = attrValues(w, 'shard');
        if (word && shards.length) {
          if (!this.topicBridges.has(word)) this.topicBridges.set(word, new Set());
          for (const s of shards) this.topicBridges.get(word).add(s);
        }
      } else if (w.type === 'agent.pref') {
        for (const [k, raw] of Object.entries(w.attrs)) {
          this.agentPrefs[k] = attrValues(w, k);
        }
      } else if (w.type === 'bridge.rule') {
        this.customBridges.push(w);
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
    const clean = shardId.replace(/\.sop$/, '');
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
      if (/^[A-Z]/.test(displayName) && /^[a-z]/.test(ent.displayName)) {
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
