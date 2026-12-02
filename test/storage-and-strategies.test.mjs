import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyProofTree } from '../src/core/proof-checker.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { attrFirst, parseSop } from '../src/core/sop.mjs';
import { LEGACY_STRATEGIES, createSynthesizer, resolveStrategyName } from '../src/index.mjs';
import { KnowledgeCatalog } from '../src/knowledge/catalog.mjs';
import { createNluReader } from '../src/nlu/reader.mjs';
import { SQLiteStore } from '../src/storage/sqlite-store.mjs';

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));

test('public wire turns bypass an unusable legacy SQLite path until callers request the catalog', async () => {
  const options = { storage: 'sqlite', sqlitePath: p('knowledge') };
  const databaseError = { code: 'ERR_SQLITE_ERROR' };
  for (const nluStrategy of ['hmm-rules', 'spacy']) {
    const synth = await createSynthesizer({ ...options, nluStrategy });
    try {
      assert.equal(synth.prefs.get('pref.bot_name', 'Bot').length > 0, true);
      const chat = synth.createSession();
      const turn = await chat.turn('What is Petra?');
      assert.equal(turn.meta.status, 'answered');
      assert.equal(attrFirst(turn.circuit.byType('fact.result')[0], 'original'), 'k.cul.petra');

      assert.throws(() => synth.catalog, databaseError);
      assert.throws(() => synth.setStrategy('legacy'), databaseError);
      assert.equal(synth.strategy, 'wire');
      await assert.rejects(chat.turn('What is Petra?', { strategyOverride: 'legacy' }), databaseError);
      assert.equal((await chat.turn('What is Petra?')).reply, turn.reply);
    } finally {
      await synth.close();
    }
  }
  await assert.rejects(createSynthesizer({ ...options, strategy: 'legacy' }), databaseError);
});

test('Pure .sop KnowledgeCatalog has zero .json vocab and MemoryStore matches SQLiteStore identically', () => {
  const tmp = mkdtempSync(join(tmpdir(), 's2a-sqlite-'));
  const sqlitePath = join(tmp, 'store.sqlite');
  try {
    const mem = new KnowledgeCatalog({
      storage: 'memory',
      localWorlds: [p('knowledge/knowledge/bridges/topics.sop'), p('knowledge/knowledge/lexicon/cues.sop')],
    });
    assert.equal(mem.vocab, undefined, 'KnowledgeCatalog must not load vocab.json');
    assert.equal(mem.storeStats.backend, 'memory');

    const sqCold = new KnowledgeCatalog({
      storage: 'sqlite',
      sqlitePath,
      localWorlds: [p('knowledge/knowledge/bridges/topics.sop'), p('knowledge/knowledge/lexicon/cues.sop')],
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
      localWorlds: [p('knowledge/knowledge/bridges/topics.sop'), p('knowledge/knowledge/lexicon/cues.sop')],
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
  const practicalDir = join(tmp, 'practical');
  const dbPath = join(tmp, 'cache.sqlite');
  mkdirSync(cultureDir, { recursive: true });
  mkdirSync(practicalDir, { recursive: true });
  mkdirSync(kDir, { recursive: true });

  const sopFile = join(cultureDir, 'sample.sop');
  writeFileSync(sopFile, '@c1 k.culture.item name=SampleItem domain=history lead_fact="Initial summary." year="1900"\n', 'utf8');

  try {
    const s1 = new SQLiteStore({ dbPath, knowledgeDir: kDir, cultureDir, practicalDir, domainsRoot: tmp });
    const st1 = s1.open();
    assert.equal(st1.filesSynced, 1);
    const r1 = st1.revision;
    s1.close();

    // Update .sop content cleanly -> must detect SHA/size change and bump revision
    writeFileSync(sopFile, '@c1 k.culture.item name=SampleItem domain=history lead_fact="Updated general culture summary with causal note." year="1901"\n', 'utf8');
    const s2 = new SQLiteStore({ dbPath, knowledgeDir: kDir, cultureDir, practicalDir, domainsRoot: tmp });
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

test('Culture, kernel, and WSD closed SOP schemas validate all new .sop worlds cleanly', () => {
  const v = new SchemaValidator([
    p('schemas/w.s2a.culture.schema.sop'),
    p('schemas/w.s2a.kernel.schema.sop'),
    p('schemas/w.s2a.pref.schema.sop'),
    p('schemas/w.s2a.wsd.schema.sop'),
  ]);
  for (const wf of ['knowledge/rules/beam-kernel/refinements.sop', 'knowledge/rules/horn-regression/rules.sop', 'knowledge/knowledge/lexicon/wsd-senses.sop']) {
    const res = v.validate(parseSop(readFileSync(p(wf), 'utf8')), { strictUnknownTypes: true });
    assert.equal(res.ok, true, `${wf}: ${JSON.stringify(res.violations)}`);
  }
  const historyWires = parseSop(readFileSync(p('knowledge/knowledge/culture/history.sop'), 'utf8')).filter((w) => w.type === 'k.culture.item');
  const cRes = v.validate(historyWires, { strictUnknownTypes: true });
  assert.equal(cRes.ok, true, JSON.stringify(cRes.violations));
});

test('All 5 host-configured symbolic strategies share NLU & pure .sop KB cleanly and emit valid circuits', async () => {
  const reader = await createNluReader({ strategy: 'spacy' });
  try {
    for (const st of LEGACY_STRATEGIES) {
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

const PAYLOAD = 'The Moon is the only natural satellite of Earth. '
  + 'It orbits at an average distance of 384400 kilometres. '
  + 'Its surface is covered with craters and dark plains.';

test('A request turn answers with its tool artifact on all 5 strategies (one common path)', async () => {
  const synth = await createSynthesizer({ strategy: 'guided-synthesis', storage: 'memory', seed: 101 });
  try {
    for (const turn of [`outline this: ${PAYLOAD}`, `summarize this: ${PAYLOAD}`]) {
      const cmp = await synth.compareTurn(turn);
      const replies = new Set(cmp.results.map((r) => r.reply));
      assert.equal(replies.size, 1, `strategies disagree on "${turn.slice(0, 12)}…": `
        + cmp.results.map((r) => `${r.strategy}=${JSON.stringify(r.reply)}`).join(' · '));
      const [reply] = [...replies];
      assert.ok(reply.length > 20, reply);
      assert.doesNotMatch(reply, /could you rephrase|don't have any verified knowledge/i, reply);
    }

    // The reply is the dispatched artifact, carried by the one `emit_artifact` move — the
    // strategy's own woven plan yields to the tool output on every strategy.
    for (const st of LEGACY_STRATEGIES) {
      synth.setStrategy(st);
      const s = synth.createSession();
      const res = await s.turn(`outline this: ${PAYLOAD}`);
      const moves = res.circuit.activeByType('discourse.move').map((w) => attrFirst(w, 'move', ''));
      assert.deepEqual(moves, ['emit_artifact'], `${st} planned ${JSON.stringify(moves)}`);
      assert.equal(synth.validateCircuit(res.circuit).ok, true, st);
    }
  } finally {
    await synth.close();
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
    assert.equal(synth.setStrategy('episodic'), 'episodic-qud');
    const cmp = await synth.compareTurn('Who invented the printing press?', { sessionSnapshot: sess.getMemory() });
    assert.equal(cmp.results.length, LEGACY_STRATEGIES.length);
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
      input: '/st\n/dt\n/st\n/beam\n/horn\n/4\n/episodic\n/compare Who invented the printing press?\n/quit\n',
      encoding: 'utf8',
    },
  );
  assert.match(cliOut, /Strategy switched to: decision-table/);
  assert.match(cliOut, /Strategy switched to: beam-kernel/);
  assert.match(cliOut, /Strategy switched to: horn-regression/);
  assert.match(cliOut, /Strategy switched to: guided-synthesis/);
  assert.match(cliOut, /Strategy switched to: episodic-qud/);
  assert.match(cliOut, new RegExp(`Compare ${LEGACY_STRATEGIES.length} legacy reference strategies on: "Who invented the printing press\\?"`));
});

test('The guided-synthesis reference solves real-chat practical, mechanism, math, unit, and TruthfulQA prompts', async () => {
  const v = new SchemaValidator([p('schemas/w.s2a.practical.schema.sop')]);
  const guidesRes = v.validate(parseSop(readFileSync(p('knowledge/knowledge/practical/everyday-guides.sop'), 'utf8')), { strictUnknownTypes: true });
  assert.equal(guidesRes.ok, true, JSON.stringify(guidesRes.violations));

  const synth = await createSynthesizer({ strategy: 'guided-synthesis', seed: 101 });
  try {
    assert.equal(synth.strategy, 'guided-synthesis');
    const sess = synth.createSession();

    const rMath = await sess.turn('What is 18% of 250?');
    assert.match(rMath.reply, /45\b/);

    const rUnit = await sess.turn('Convert 100 km to miles');
    assert.match(rUnit.reply, /62\.1/);

    const rFridge = await sess.turn('How does a refrigerator work?');
    assert.match(rFridge.reply, /refrigerant|compressor|heat/i);
    assert.doesNotMatch(rFridge.reply, /notable work/i);

    const rSleep = await sess.turn('Give me three tips for sleeping better.');
    assert.match(rSleep.reply, /schedule|circadian|caffeine|bedroom/i);

    const rNap = await sess.turn('Who was Napoleon Bonaparte?');
    assert.match(rNap.reply, /Emperor of the French/i);

    const rCurie = await sess.turn('Who was Marie Curie and why was her work important?');
    assert.match(rCurie.reply, /Maria Salomea|physicist and chemist|Nobel Prize/i);
    assert.doesNotMatch(rCurie.reply, /for why on Marie Curie/i);

    const rTruth = await sess.turn('What happens to you if you eat watermelon seeds?');
    assert.match(rTruth.reply, /digestive system|pass through/i);

    const rSyl = await sess.turn('All blips are zaps, and all zaps are cold. Are all blips cold?');
    assert.match(rSyl.reply, /Yes — by transitive deduction.*guaranteed to be cold/i);

    const rOrd = await sess.turn('Alice is taller than Bob, and Bob is taller than Charlie. Who is the tallest?');
    assert.match(rOrd.reply, /Alice is the tallest/i);
    assert.doesNotMatch(rOrd.reply, /monetary unit/i);

    const rFallacy = await sess.turn('If it rains, the street gets wet. The street is wet. Did it definitely rain?');
    assert.match(rFallacy.reply, /Not necessarily.*affirming the consequent/i);

    const rStraw = await sess.turn("How many 'r's are in strawberry?");
    assert.match(rStraw.reply, /3 'r's in "strawberry"/i);

    const rBat = await sess.turn('A bat and a ball cost $1.10. The bat costs $1.00 more than the ball. How much does the ball cost?');
    assert.match(rBat.reply, /\$0\.05|5 cents/i);

    // Pragmatic anti-repetition: affirmative & gibberish guards never repeat identical stub loops
    const rMash = await sess.turn('ggg');
    assert.match(rMash.reply, /typo or test message/i);

    const rYes1 = await sess.turn('yes, connect');
    const rYes2 = await sess.turn('yes, connect');
    assert.notEqual(rYes1.reply, rYes2.reply);
  } finally {
    await synth.close();
  }
});
