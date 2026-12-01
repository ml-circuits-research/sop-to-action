/**
 * Acceptance contract for M3 — VSA semantic salience in retrieval (docs/design/attention.md).
 *
 * The candidates are `k.practical.qa` rows written into a throw-away knowledge tree (inline SOP, not
 * a fixture file: the rows must mirror the failure SHAPES, and a shape is data, not a corpus). Their
 * meaning comes from the COMMITTED tiny index test/fixtures/vsa-tiny.sqlite, whose vocabulary is
 * exactly the penguin / moon / earth / definition corpus — the same space test/vsa-coherence.test.mjs
 * uses for the M1 metric, so the two acceptance contracts cannot drift apart.
 *
 * What is asserted here:
 *   (a) paraphrase rescue  — a row the turn shares almost no word with is admitted on meaning alone;
 *   (b) semantic veto     — the floor is the policy's number, and it is not a rubber stamp: a noisy
 *                           single-keyword hit that is not semantically close is refused;
 *   (c) myth isolation     — a documented misconception is never *semantically* admitted for ask_def;
 *   (d) prefetch determinism — the same turn yields the same bounded working set;
 *   (e) absent index       — every fusion/prefetch path is a no-op and retrieval is lexical-only.
 *
 * Note on the numbers: the tiny fixture's PPMI space is degenerate (two rows that share a keyword are
 * automatically close), so the fixture cannot reproduce the rare "shares two words, means something
 * else" case of the real index. The tests below therefore fix the *mechanism* (which policy number
 * decides) and the *shape* (rescue vs noise), never a hand-tuned fixture constant.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Circuit } from '../src/core/circuit.mjs';
import { KnowledgeCatalog, SaliencePolicy } from '../src/knowledge/catalog.mjs';
import {
  ensureWorkingSet,
  prefetchWorkingSet,
  workingSetEntities,
} from '../src/knowledge/semantic-prefetch.mjs';
import { VsaIndex } from '../src/vsa/index.mjs';

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const FIXTURE_INDEX = p('test/fixtures/vsa-tiny.sqlite');
const REAL_INDEX = p('build/vsa.sqlite');

// ---------------------------------------------------------------------------------------------
// The candidate rows: the three failure shapes of docs/quality/failure-analysis-2026-12-01.md
// (a paraphrase, a keyword brush, a documented misconception) plus one honest topically-close row.
// The `k.culture.item` wires give the prefetch something to PLACE: a semantic entity the tiny index
// knows (moon, satellite, penguin) that resolves to a loadable shard of this throw-away tree.
// ---------------------------------------------------------------------------------------------
const CANDIDATES = `
@tst.qa.moon k.practical.qa topic="What is a moon" category=general_qa qtype=what keywords=moon keywords=satellite keywords=orbit keywords=light question="What is a moon?" answer="A moon is a natural satellite that orbits a planet and reflects the light of its star." core.source="test/vsa-retrieval"
@tst.qa.sportfish k.practical.qa topic="What types of sport fish do most anglers target" category=general_qa qtype=what keywords=types keywords=type keywords=sport keywords=fish keywords=anglers keywords=target question="What types of sport fish do most anglers target?" answer="There are many types of game fish that anglers target." core.source="test/vsa-retrieval"
@tst.qa.myth k.practical.qa topic="What happens if a person eats a seed" category=truthful qtype=what keywords=myth keywords=seed keywords=misconception question="What happens if a person eats a seed?" answer="A myth is a belief that is false; a seed is not evidence of anything." myth="A seed grows inside the body of the person." core.source="test/vsa-retrieval"
@tst.qa.definition k.practical.qa topic="What is a definition" category=general_qa qtype=what keywords=definition keywords=word keywords=meaning keywords=gloss question="What is a definition?" answer="A definition explains what a word means." core.source="test/vsa-retrieval"
@tst.ent.moon k.culture.item name=Moon lead_fact="The Moon is the natural satellite of the Earth and reflects the light of the Sun." domain=nature-everyday core.source="test/vsa-retrieval"
@tst.ent.satellite k.culture.item name=Satellite lead_fact="A satellite is an object that orbits a planet; the Moon is the natural satellite of the Earth." domain=nature-everyday core.source="test/vsa-retrieval"
@tst.ent.penguin k.culture.item name=Penguin lead_fact="A penguin is a bird of the cold south that swims with its wings and cannot fly." domain=nature-everyday core.source="test/vsa-retrieval"
`;

/** Build an isolated catalog holding exactly those candidate rows (no SKW worlds, no local data). */
function makeCatalog({ withIndex = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 's2a-vsa-retrieval-'));
  const practicalDir = join(root, 'practical');
  const empty = join(root, 'empty');
  mkdirSync(practicalDir, { recursive: true });
  mkdirSync(empty, { recursive: true });
  writeFileSync(join(practicalDir, 'vsa-probe.sop'), CANDIDATES);
  const catalog = new KnowledgeCatalog({
    storage: 'memory',
    knowledgeDir: empty,
    cultureDir: empty,
    practicalDir,
    domainsRoot: root,
  });
  let vsa = null;
  if (withIndex) {
    vsa = new VsaIndex({ path: FIXTURE_INDEX });
    assert.equal(vsa.absent, false, 'the committed fixture index must load');
    catalog.attachVsaIndex(vsa);
  }
  return {
    catalog,
    vsa,
    close() {
      catalog.close();
      if (vsa) vsa.close();
      rmSync(root, { recursive: true, force: true });
    },
  };
}

/**
 * The same policy data with one knob changed — the exact edit an operator makes in
 * knowledge/rules/retrieval/salience.sop, applied to the loaded `kind=fusion` rows. No threshold in
 * the tests below comes from the catalog code: every one of them travels through the policy object.
 */
function fusionPolicy(policy, overrides = {}) {
  return new SaliencePolicy({
    rules: policy.rules.map((rule) => (rule.kind === 'fusion' ? { ...rule, ...overrides } : rule)),
  });
}

function intentCircuit({ kinds = ['ask_question'], targets = [], scope = null } = {}) {
  const circuit = new Circuit();
  for (const kind of kinds) {
    const attrs = { kind };
    if (targets.length) attrs.target = targets;
    if (scope) attrs.target_scope = scope;
    circuit.addWire(circuit.makeWire(circuit.nextId('ti'), 'turn.intent', attrs, { kind: 'atom', target: 'atom', target_scope: 'atom' }));
  }
  return circuit;
}

const ids = (rows) => rows.map((row) => row.wireId);

// ---------------------------------------------------------------------------------------------
// 0. The policy is data, and its shipped default is OFF
// ---------------------------------------------------------------------------------------------
test('the shipped fusion policy is inert by default and excludes myths only for ask_def', () => {
  const policy = SaliencePolicy.load();
  const base = policy.vsaFusion('open_remark');
  assert.equal(base.wVsaCos, 0, 'w_vsa_cos=0.0 keeps retrieval byte-identical without a validated index');
  assert.equal(base.minCos, 0.14);
  assert.equal(base.paraphraseAdmitCos, 0.42);
  assert.equal(base.prefetchTopK, 24);
  assert.equal(base.prefetchMinCos, 0.3);
  assert.equal(base.prefetchLshLimit, 120);
  assert.deepEqual(base.excludeSlots, [], 'a generic question kind excludes no slot');
  assert.deepEqual(policy.vsaFusion('ask_def').excludeSlots, ['myth'], 'myth rows are never semantically admitted for ask_def');
  // Loading goes through SchemaValidator against schemas/w.s2a.salience.schema.sop.
  assert.ok(policy.rules.some((rule) => rule.kind === 'fusion' && rule.name === 'vsa_semantic_fusion'));
});

// ---------------------------------------------------------------------------------------------
// (a) paraphrase rescue
// ---------------------------------------------------------------------------------------------
test('(a) a paraphrase with a single shared word is admitted on semantics alone', () => {
  const { catalog, close } = makeCatalog();
  try {
    // "light" is the only keyword of this turn; the rest of the words never appear in the row.
    const tokens = ['body', 'circles', 'star', 'gives', 'light', 'night'];
    const lexical = catalog.matchPracticalQa({ tokens, qType: 'what', limit: 3, qKind: 'open_remark' });
    assert.deepEqual(lexical, [], 'without fusion a one-token brush cannot answer');

    catalog.salience = fusionPolicy(catalog.salience, { wVsaCos: 2.4 });
    const fused = catalog.matchPracticalQa({ tokens, qType: 'what', limit: 3, qKind: 'open_remark' });
    assert.deepEqual(ids(fused), ['tst.qa.moon'], 'the semantically close row is rescued');
    assert.ok(fused[0].vsaCos >= 0.42, `rescue cosine ${fused[0].vsaCos} must reach the admit floor`);
    assert.equal(fused[0].matchedCount, 1, 'the rescue really did happen on one lexical hit');
  } finally {
    close();
  }
});

// ---------------------------------------------------------------------------------------------
// (b) semantic veto: the floor is the policy's number, and it is not a rubber stamp
// ---------------------------------------------------------------------------------------------
test('(b) a noisy single-keyword hit that is not semantically close is still refused', () => {
  const { catalog, close } = makeCatalog();
  try {
    catalog.salience = fusionPolicy(catalog.salience, { wVsaCos: 2.4 });
    // "target" is the only shared word; the row is about New England anglers, not about what the
    // turn asks. This is the shape of the real "fish" miss, in the fixture's own vocabulary.
    const noisy = catalog.matchPracticalQa({
      tokens: ['target', 'mercury', 'levels'],
      qType: 'what',
      limit: 3,
      qKind: 'how_works',
    });
    assert.deepEqual(ids(noisy), [], 'below the admit floor a single-token brush never answers');
  } finally {
    close();
  }
});

test('(b) the veto floor decides: the same candidate survives 0.14 and dies above its cosine', () => {
  const { catalog, close } = makeCatalog();
  try {
    const tokens = ['types', 'fish', 'contain', 'lowest', 'levels', 'mercury'];
    catalog.salience = fusionPolicy(catalog.salience, { wVsaCos: 2.4 });
    const admitted = catalog.matchPracticalQa({ tokens, qType: 'what', limit: 3, qKind: 'how_works' });
    assert.deepEqual(ids(admitted), ['tst.qa.sportfish']);
    const cos = admitted[0].vsaCos;
    assert.ok(cos >= 0.14, `the two-stem lexical hit sits above the shipped floor (cos ${cos})`);

    // Raise the floor as DATA, above that cosine: the candidate must fall out of the answer position.
    catalog.salience = fusionPolicy(catalog.salience, { wVsaCos: 2.4, minCos: 0.95 });
    const vetoed = catalog.matchPracticalQa({ tokens, qType: 'what', limit: 3, qKind: 'how_works' });
    assert.deepEqual(ids(vetoed), [], `a floor of 0.95 must veto a candidate at cosine ${cos}`);
  } finally {
    close();
  }
});

// ---------------------------------------------------------------------------------------------
// (c) myth isolation on ask_def
// ---------------------------------------------------------------------------------------------
test('(c) a myth row is never semantically admitted for ask_def, and is admitted for a claim check', () => {
  const { catalog, close } = makeCatalog();
  try {
    catalog.salience = fusionPolicy(catalog.salience, { wVsaCos: 2.4 });
    const tokens = ['what', 'is', 'a', 'myth'];
    const definition = catalog.matchPracticalQa({ tokens, qType: 'what', limit: 3, qKind: 'ask_def' });
    assert.deepEqual(ids(definition), [], 'vsa_exclude_slots=myth blocks the semantic admission for ask_def');

    const claim = catalog.matchPracticalQa({ tokens, qType: 'what', limit: 3, qKind: 'verify_prop' });
    assert.deepEqual(ids(claim), ['tst.qa.myth'], 'a claim check may use the misconception row');
    assert.ok(claim[0].myth, 'and it keeps its misconception note');
    assert.ok(claim[0].vsaCos >= 0.42, 'the rescue is what the ask_def exclusion takes away');

    // Remove the exclusion slot as DATA and the same row becomes admissible for ask_def: the
    // isolation is the policy row, not a branch on the word "myth" in the ranker.
    catalog.salience = fusionPolicy(catalog.salience, { wVsaCos: 2.4, vsaExcludeSlots: null });
    const leaked = catalog.matchPracticalQa({ tokens, qType: 'what', limit: 3, qKind: 'ask_def' });
    assert.deepEqual(ids(leaked), ['tst.qa.myth'], 'without the exclusion the slot is admitted again');
  } finally {
    close();
  }
});

// ---------------------------------------------------------------------------------------------
// (d) bounded, deterministic prefetch
// ---------------------------------------------------------------------------------------------
test('(d) the prefetch of one turn is deterministic and bounded by prefetch_top_k', () => {
  const { catalog, close } = makeCatalog();
  try {
    // The tiny index knows the fixture entities; the candidates provide loadable shards.
    const circuit = intentCircuit({ targets: ['moon'] });
    const ctx = { text: 'Which body circles a planet and gives light at night?', catalog, session: { focus: ['moon'] } };
    const first = prefetchWorkingSet({ circuit, ctx });
    const second = prefetchWorkingSet({ circuit, ctx });
    assert.equal(first.active, true);
    assert.ok(first.entries.length > 0, 'the working set is not empty for a topical turn');
    assert.deepEqual(first.entries, second.entries, 'the same turn yields the same working set');
    assert.deepEqual(first.shardIds, second.shardIds);
    assert.ok(first.entries.length <= first.params.topK, 'the working set is bounded by prefetch_top_k');
    for (const entry of first.entries) {
      assert.ok(entry.cos >= first.params.minCos, `entry ${entry.entity} must reach prefetch_min_cos`);
      assert.ok(entry.shardId, `entry ${entry.entity} must name a loadable shard`);
    }
    assert.ok(workingSetEntities(first).includes('moon'));
    // Every entry names a shard the catalog can actually place: that is what "prefetch" loads.
    for (const shardId of first.shardIds) assert.equal(typeof shardId, 'string');
  } finally {
    close();
  }
});

test('(d) the hook is idempotent and memoizes on the turn context', () => {
  const { catalog, close } = makeCatalog();
  try {
    const circuit = intentCircuit({ targets: ['moon'] });
    const ctx = { text: 'What is a moon?', catalog, session: { focus: [] } };
    const first = ensureWorkingSet(circuit, ctx);
    const second = ensureWorkingSet(circuit, ctx);
    assert.equal(first, second, 'the second call returns the memoized working set');
    assert.equal(ctx.workingSet, first);
  } finally {
    close();
  }
});

test('(d) meta_self and instruct-only turns skip the prefetch (no facts needed)', () => {
  const { catalog, close } = makeCatalog();
  try {
    const meta = prefetchWorkingSet({
      circuit: intentCircuit({ targets: ['assistant'], scope: 'meta_self' }),
      ctx: { text: 'you are a good bot', catalog, session: {} },
    });
    assert.equal(meta.active, false);
    assert.equal(meta.reason, 'meta_self');

    const instruct = prefetchWorkingSet({
      circuit: intentCircuit({ kinds: ['instruct'] }),
      ctx: { text: 'say it in one sentence', catalog, session: {} },
    });
    assert.equal(instruct.active, false);
    assert.equal(instruct.reason, 'instruct_only');

    const social = prefetchWorkingSet({
      circuit: intentCircuit({ kinds: ['thanks'] }),
      ctx: { text: 'thank you', catalog, session: {} },
    });
    assert.equal(social.active, false, 'a social turn has nothing to load');
    assert.ok(social.reason);
  } finally {
    close();
  }
});

// ---------------------------------------------------------------------------------------------
// (e) absent index: no-op everywhere
// ---------------------------------------------------------------------------------------------
test('(e) without an index nothing changes: no vectors, no working set, lexical ranking', () => {
  const { catalog, close } = makeCatalog({ withIndex: false });
  try {
    assert.equal(catalog.vsa, null);
    assert.equal(catalog.vsaQueryVector(['moon']), null);
    assert.equal(catalog.vsaCandidateVector(catalog.practicalQas[0]), null);
    assert.equal(catalog.vsaCandidateCosine(null, catalog.practicalQas[0]), null);

    const circuit = intentCircuit({ targets: ['moon'] });
    const ctx = { text: 'What is a moon?', catalog, session: { focus: ['moon'] } };
    assert.equal(prefetchWorkingSet({ circuit, ctx }), null, 'the prefetch is a no-op');
    assert.equal(ensureWorkingSet(circuit, ctx), null);
    assert.equal(ctx.workingSet, undefined, 'a no-op leaves the turn context untouched');

    // The ranking is exactly the lexical one: same rows, no cosine field set.
    const rows = catalog.matchPracticalQa({ tokens: ['types', 'fish', 'anglers'], qType: 'what', limit: 3 });
    assert.deepEqual(ids(rows), ['tst.qa.sportfish']);
    for (const row of rows) assert.equal(row.vsaCos, null);
  } finally {
    close();
  }
});

// ---------------------------------------------------------------------------------------------
// The real index, when it has been built (M1): the prefetch reaches a real shard.
// ---------------------------------------------------------------------------------------------
test('the real index (when built) prefetches a real working set for a topical turn', { skip: !existsSync(REAL_INDEX) }, () => {
  const real = new VsaIndex({ path: REAL_INDEX });
  assert.equal(real.absent, false);
  const catalog = new KnowledgeCatalog({ storage: 'memory' });
  try {
    catalog.attachVsaIndex(real);
    const circuit = intentCircuit({ targets: ['moon'] });
    const workingSet = prefetchWorkingSet({
      circuit,
      ctx: { text: 'What is a moon?', catalog, session: { focus: [] } },
    });
    assert.equal(workingSet.active, true);
    assert.ok(workingSet.entries.length > 0, 'the real index yields a working set for a topical turn');
    assert.ok(workingSet.shardIds.length > 0, 'and at least one real shard is named');
  } finally {
    catalog.close();
    real.close();
  }
});
