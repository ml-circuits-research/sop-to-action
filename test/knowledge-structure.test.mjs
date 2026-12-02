import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { parseSop } from '../src/core/sop.mjs';
import { discoverWorldPrefixes } from '../src/knowledge/catalog.mjs';
import { DEFAULT_DOMAINS_ROOT, discoverDomains, discoverSopSources } from '../src/storage/sop-discovery.mjs';
import { DEFAULT_PREFS_DIR, PreferenceStore } from '../src/knowledge/preferences.mjs';

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));

const STRATEGY_RULE_FILES = {
  'decision-table': ['tables.sop', 35],
  'beam-kernel': ['refinements.sop', 17],
  'horn-regression': ['rules.sop', 8],
  'guided-synthesis': ['rules.sop', 0],
  'episodic-qud': ['rules.sop', 0],
};

test('PreferenceStore loads knowledge/preferences/style.sop with typed getters', () => {
  const prefs = new PreferenceStore({ dir: p('knowledge/preferences') });
  assert.equal(prefs.get('tone'), 'curious_and_warm');
  assert.equal(prefs.getNumber('max_sentences'), 4);
  assert.equal(typeof prefs.getNumber('max_sentences'), 'number');
  assert.equal(prefs.getBool('prefer_contrasts'), true);
  assert.equal(prefs.getBool('avoid_dry_lists'), true);
  assert.equal(prefs.getNumber('min_rich_findings'), 2);
  assert.deepEqual(prefs.getAll('tone'), ['curious_and_warm']);
  assert.equal(prefs.get('missing_key', 'fallback'), 'fallback');
  assert.deepEqual(Object.keys(prefs.all()).sort(), [
    'avoid_dry_lists',
    'max_sentences',
    'min_rich_findings',
    'pref.abstain_when',
    'pref.acknowledgments',
    'pref.answer_first',
    'pref.bot_name',
    'pref.clarifications',
    'pref.clarify_when',
    'pref.digressions',
    'pref.full_name',
    'pref.repeat',
    'pref.rotate_patterns',
    'prefer_contrasts',
    'prefer_memory_bridges',
    'tone',
  ]);
  assert.equal(DEFAULT_PREFS_DIR, p('knowledge/preferences'));
});

test('agent.pref schema accepts the real style.sop and rejects unknown non-prefixed keys', () => {
  const validator = new SchemaValidator([p('schemas/w.s2a.pref.schema.sop')]);

  const realWires = parseSop(readFileSync(p('knowledge/preferences/style.sop'), 'utf8'));
  const realRes = validator.validate(realWires, { strictUnknownTypes: true });
  assert.equal(realRes.ok, true, JSON.stringify(realRes.violations));

  const futureRes = validator.validate(
    parseSop('@pref.future agent.pref tone=curious_and_warm pref.humor=light pref.topics=science'),
    { strictUnknownTypes: true },
  );
  assert.equal(futureRes.ok, true, JSON.stringify(futureRes.violations));

  const badRes = validator.validate(
    parseSop('@pref.bad agent.pref tone=curious_and_warm bogus_key=1'),
    { strictUnknownTypes: true },
  );
  assert.equal(badRes.ok, false);
  assert.ok(badRes.violations.some((v) => v.kind === 'unknown-key' && v.key === 'bogus_key'));

  const badKindRes = validator.validate(
    parseSop('@pref.kind agent.pref max_sentences=lots'),
    { strictUnknownTypes: true },
  );
  assert.equal(badKindRes.ok, false);
  assert.ok(badKindRes.violations.some((v) => v.kind === 'domain' && v.key === 'max_sentences'));
});

test('discoverDomains finds culture, practical, and any fixture domain dropped under a root', () => {
  const domains = discoverDomains(DEFAULT_DOMAINS_ROOT);
  assert.ok(domains.includes('culture'), `domains: ${domains.join(',')}`);
  assert.ok(domains.includes('practical'), `domains: ${domains.join(',')}`);
  assert.ok(existsSync(join(DEFAULT_DOMAINS_ROOT, 'culture', 'history.sop')));

  const fixtureRoot = mkdtempSync(join(tmpdir(), 's2a-domains-'));
  try {
    for (const domain of ['weather', 'logistics']) {
      const dir = join(fixtureRoot, domain);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'notes.sop'), '@w1 k.fact.dummy name=fixture\n');
    }
    writeFileSync(join(fixtureRoot, 'not-a-domain.sop'), '@w2 k.fact.dummy name=file\n');
    assert.deepEqual(discoverDomains(fixtureRoot), ['logistics', 'weather']);

    // local domains are walked recursively: nested source/category folders are shard namespaces
    mkdirSync(join(fixtureRoot, 'weather', 'sample-source', 'sample-category'), { recursive: true });
    writeFileSync(join(fixtureRoot, 'weather', 'sample-source', 'sample-category', '0001.sop'), '@w3 k.fact.dummy name=nested\n');
    mkdirSync(join(fixtureRoot, 'weather', '.hidden'), { recursive: true });
    writeFileSync(join(fixtureRoot, 'weather', '.hidden', 'skip.sop'), '@w4 k.fact.dummy name=hidden\n');
    const discovered = discoverSopSources({ domainsRoot: fixtureRoot, knowledgeDir: join(fixtureRoot, 'no-skw-worlds') });
    const weather = discovered.filter((f) => f.relPath.startsWith('weather/')).map((f) => [f.relPath, f.shardId]);
    assert.deepEqual(weather, [
      ['weather/notes.sop', 'weather/notes'],
      ['weather/sample-source/sample-category/0001.sop', 'weather/sample-source/sample-category/0001'],
    ]);
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});

test('knowledge/rules/<strategy>/ exists for all 5 strategies; comment-only files parse to zero wires', () => {
  for (const [strategy, [fileName, expectedWires]] of Object.entries(STRATEGY_RULE_FILES)) {
    const dir = p(`knowledge/rules/${strategy}`);
    assert.ok(existsSync(dir), `missing rules dir for ${strategy}`);
    assert.deepEqual(readdirSync(dir).filter((f) => f.endsWith('.sop')), [fileName]);
    const wires = parseSop(readFileSync(join(dir, fileName), 'utf8'));
    assert.equal(wires.length, expectedWires, `${strategy}/${fileName}`);
  }
});

test('catalog allowed shard prefixes are discovered from SKW index.json plus local domains', () => {
  const prefixes = discoverWorldPrefixes();
  assert.ok(prefixes.includes('culture/'), `prefixes: ${prefixes.join(',')}`);
  assert.ok(prefixes.includes('practical/'), `prefixes: ${prefixes.join(',')}`);
  assert.ok(prefixes.includes('k.animals/'), `prefixes: ${prefixes.join(',')}`);
  assert.ok(prefixes.includes('k.words/'), `prefixes: ${prefixes.join(',')}`);
  assert.equal(new Set(prefixes).size, prefixes.length);
});