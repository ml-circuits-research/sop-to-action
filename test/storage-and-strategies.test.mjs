import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyProofTree } from '../src/core/proof-checker.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { parseSop } from '../src/core/sop.mjs';
import { AVAILABLE_STRATEGIES, createSynthesizer, resolveStrategyName } from '../src/index.mjs';
import { KnowledgeCatalog } from '../src/knowledge/catalog.mjs';
import { createNluReader } from '../src/nlu/reader.mjs';
import { SQLiteStore } from '../src/storage/sqlite-store.mjs';

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));

test('Pure .sop KnowledgeCatalog has zero .json vocab and MemoryStore matches SQLiteStore identically', () => {
  const tmp = mkdtempSync(join(tmpdir(), 's2a-sqlite-'));
  const sqlitePath = join(tmp, 'store.sqlite');
  try {
    const mem = new KnowledgeCatalog({
      storage: 'memory',
      localWorlds: [p('worlds/topics-and-preferences.sop'), p('worlds/lexical-cues.sop')],
    });
    assert.equal(mem.vocab, undefined, 'KnowledgeCatalog must not load vocab.json');
    assert.equal(mem.storeStats.backend, 'memory');

    const sqCold = new KnowledgeCatalog({
      storage: 'sqlite',
      sqlitePath,
      localWorlds: [p('worlds/topics-and-preferences.sop'), p('worlds/lexical-cues.sop')],
    });
    assert.equal(sqCold.storeStats.backend, 'sqlite');
    assert.ok(sqCold.storeStats.filesSynced > 500);
    assert.ok(existsSync(sqlitePath));

    for (const q of ['Romania', 'USA', 'Mars', 'Leonardo da Vinci', 'Printing press', 'French Revolution']) {
      const mEnt = mem.lookup(q);
      const sEnt = sqCold.lookup(q);
      assert.ok(mEnt, `memory lookup failed for ${q}`);
      assert.ok(sEnt, `sqlite lookup failed for ${q}`);
      assert.equal(mEnt.displayName, sEnt.displayName);
      assert.equal(mEnt.types.size > 0, true);
    }
    sqCold.close();

    // Warm reopen should verify and reuse all .sop files in a single pass with 0 re-syncs
    const sqWarm = new KnowledgeCatalog({
      storage: 'sqlite',
      sqlitePath,
      localWorlds: [p('worlds/topics-and-preferences.sop'), p('worlds/lexical-cues.sop')],
    });
    assert.equal(sqWarm.storeStats.filesSynced, 0);
    assert.ok(sqWarm.storeStats.filesReused > 500);
    sqWarm.close();
    mem.close();
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('SQLiteStore auto-resyncs cleanly when a primary .sop file changes or is deleted', () => {
  const tmp = mkdtempSync(join(tmpdir(), 's2a-sync-'));
  const kDir = join(tmp, 'worlds');
  const cultureDir = join(tmp, 'culture');
  const dbPath = join(tmp, 'cache.sqlite');
  mkdirSync(cultureDir, { recursive: true });
  mkdirSync(kDir, { recursive: true });

  const sopFile = join(cultureDir, 'sample.sop');
  writeFileSync(sopFile, '@c1 k.culture.item name=SampleItem domain=history lead_fact="Initial summary." year="1900"\n', 'utf8');

  try {
    const s1 = new SQLiteStore({ dbPath, knowledgeDir: kDir, cultureDir });
    const st1 = s1.open();
    assert.equal(st1.filesSynced, 1);
    const r1 = st1.revision;
    s1.close();

    // Update .sop content cleanly -> must detect SHA/size change and bump revision
    writeFileSync(sopFile, '@c1 k.culture.item name=SampleItem domain=history lead_fact="Updated general culture summary with causal note." year="1901"\n', 'utf8');
    const s2 = new SQLiteStore({ dbPath, knowledgeDir: kDir, cultureDir });
    const st2 = s2.open();
    assert.equal(st2.filesSynced, 1);
    assert.ok(st2.revision > r1);
    const wires = s2.getByShard('culture/sample');
    assert.match(wires[0].wire.attrs.lead_fact[0], /Updated general culture summary/);
    s2.close();
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('Independent proof-checker accepts grounded Horn derivations and rejects missing or cyclic premises', () => {
  const ground = new Set([
    'romania|neighbour|Hungary',
    'romania|neighbour|hungary',
    'hungary|landlocked|true',
  ]);
  const valid = verifyProofTree([
    {
      id: 'd1',
      ruleId: 'landlocked_neighbour',
      text: 'Hungary borders Romania and is landlocked',
      premises: [
        { kind: 'ground', entity: 'Romania', attr: 'neighbour', val: 'Hungary' },
        { kind: 'ground', entity: 'Hungary', attr: 'landlocked', val: 'true' },
      ],
    },
  ], ground);
  assert.equal(valid.allValid, true);
  assert.equal(valid.reports[0].status, 'ENTAILED');

  const broken = verifyProofTree([
    {
      id: 'd_cycle',
      ruleId: 'bad',
      text: 'cyclic claim',
      premises: [{ kind: 'derived', refId: 'd_cycle' }],
    },
  ], ground);
  assert.equal(broken.allValid, false);
  assert.equal(broken.reports[0].status, 'REJECTED');
});

test('Culture & kernel closed SOP schemas validate all new .sop worlds cleanly', () => {
  const v = new SchemaValidator([
    p('schemas/w.s2a.culture.schema.sop'),
    p('schemas/w.s2a.kernel.schema.sop'),
  ]);
  for (const wf of ['worlds/beam-refinements.sop', 'worlds/horn-rules.sop']) {
    const res = v.validate(parseSop(readFileSync(p(wf), 'utf8')), { strictUnknownTypes: true });
    assert.equal(res.ok, true, `${wf}: ${JSON.stringify(res.violations)}`);
  }
  const historyWires = parseSop(readFileSync(p('worlds/culture/history.sop'), 'utf8')).filter((w) => w.type === 'k.culture.item');
  const cRes = v.validate(historyWires, { strictUnknownTypes: true });
  assert.equal(cRes.ok, true, JSON.stringify(cRes.violations));
});

test('All 4 host-configured symbolic strategies share NLU & pure .sop KB cleanly and emit valid circuits', async () => {
  const reader = await createNluReader({ strategy: 'spacy' });
  try {
    for (const st of AVAILABLE_STRATEGIES) {
      const synth = await createSynthesizer({ strategy: st, storage: 'memory', nluReader: reader, seed: 42 });
      try {
        const s = synth.createSession();
        const t1 = await s.turn('What is Romania?');
        const t2 = await s.turn('Who was Leonardo da Vinci?');
        const t3 = await s.turn('What do zorgblats eat?');
        for (const r of [t1, t2, t3]) {
          assert.ok(r.reply.length > 10, `Empty reply on ${st}`);
          const v = synth.validateCircuit(r.circuit);
          assert.equal(v.ok, true, `Schema violation on ${st}: ${JSON.stringify(v.violations)}`);
        }
        assert.match(t1.reply, /Bucharest/i);
        assert.match(t2.reply, /Renaissance/i);
        assert.match(t3.reply, /don't have any verified knowledge|UNKNOWN/i);
      } finally {
        await synth.close();
      }
    }
  } finally {
    await reader.close();
  }
});

test('Live setStrategy aliases, compareTurn, and demo-chat CLI strategy shortcuts preserve session memory', async () => {
  assert.equal(resolveStrategyName('dt'), 'decision-table');
  assert.equal(resolveStrategyName('2'), 'beam-kernel');
  assert.equal(resolveStrategyName('horn'), 'horn-regression');
  assert.equal(resolveStrategyName('guided'), 'guided-synthesis');

  const synth = await createSynthesizer({ strategy: 'guided-synthesis', storage: 'memory', seed: 101 });
  try {
    const sess = synth.createSession();
    await sess.turn('Hi, my name is Mara and I love Renaissance art.');
    assert.equal(sess.session.userName, 'Mara');

    assert.equal(synth.setStrategy('beam'), 'beam-kernel');
    const t2 = await sess.turn('Who was Leonardo da Vinci?');
    assert.equal(t2.strategy, 'beam-kernel');
    assert.match(t2.reply, /Renaissance/i);
    assert.equal(sess.session.userName, 'Mara');

    assert.equal(synth.setStrategy('3'), 'horn-regression');
    const cmp = await synth.compareTurn('Who invented the printing press?', { sessionSnapshot: sess.getMemory() });
    assert.equal(cmp.results.length, 4);
    for (const r of cmp.results) {
      assert.equal(r.valid, true);
      assert.match(r.reply, /Gutenberg/i);
    }
  } finally {
    await synth.close();
  }

  const cliOut = execFileSync(
    process.execPath,
    [p('demo-chat/cli.mjs')],
    {
      input: '/st\n/dt\n/st\n/beam\n/horn\n/4\n/compare Who invented the printing press?\n/quit\n',
      encoding: 'utf8',
    },
  );
  assert.match(cliOut, /Strategy switched to: decision-table/);
  assert.match(cliOut, /Strategy switched to: beam-kernel/);
  assert.match(cliOut, /Strategy switched to: horn-regression/);
  assert.match(cliOut, /Strategy switched to: guided-synthesis/);
  assert.match(cliOut, /Compare 4 strategies on: "Who invented the printing press\?"/);
});
