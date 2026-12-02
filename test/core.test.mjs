import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSop, formatSop, readVal, attrFirst } from '../src/core/sop.mjs';
import { SchemaValidator } from '../src/core/schema-validator.mjs';
import { Circuit } from '../src/core/circuit.mjs';
import { KnowledgeCatalog } from '../src/knowledge/catalog.mjs';
import { DecisionTableEngine } from '../src/strategies/decision-table.mjs';
import { createSynthesizer } from '../src/index.mjs';
import { createSpellBridge } from '../demo-chat/spell-bridge.mjs';
import { World } from '../../soplang-words-lib/docs/sopworld.mjs';

test('SOP Lang v1.1 parser handles # inside atoms, quoted escapes, refs, vars, and repeated keys', () => {
  const input = `
# Leading comment
@k1 k.music.key name="G major" signature=F# chord=G chord=Am
@r1 dt.rule group=g_plan name=r1 f.q_kind=why f.q_kind=ask_prop op=solve.abduce target=$k1 var=?x
`;
  const wires = parseSop(input);
  assert.equal(wires.length, 2);
  assert.equal(attrFirst(wires[0], 'signature'), 'F#');
  assert.equal(attrFirst(wires[0], 'name'), 'G major');
  assert.deepEqual(wires[0].attrs.chord, ['G', 'Am']);
  assert.equal(readVal(wires[1].attrs.target[0]).kind, 'ref');
  assert.equal(readVal(wires[1].attrs.var[0]).kind, 'var');
  assert.equal(parseSop(formatSop(wires)).length, 2);
});

test('DecisionTableEngine loads knowledge/rules/decision-table/tables.sop and exports Markdown table', () => {
  const dtPath = fileURLToPath(new URL('../knowledge/rules/decision-table/tables.sop', import.meta.url));
  const engine = new DecisionTableEngine([dtPath]);
  assert.ok(engine.groups.length >= 5);
  assert.ok(engine.rules.length >= 12);
  const md = engine.exportMarkdownTable();
  assert.match(md, /g_replan/);
  assert.match(md, /plan_open_serendipity/);
});

test('KnowledgeCatalog lazily resolves penguin, Mars, Romania, and Venus from sop-knowledge-worlds', () => {
  const cat = new KnowledgeCatalog({
    localWorlds: [fileURLToPath(new URL('../knowledge/knowledge/bridges/topics.sop', import.meta.url))],
  });
  const penguin = cat.lookup('penguins');
  assert.ok(penguin);
  assert.equal(cat.getAttr(penguin, 'class')[0], 'bird');
  assert.ok(cat.getAttr(penguin, 'cannot').includes('fly'));

  const mars = cat.lookup('Mars');
  assert.ok(mars);
  assert.equal(cat.getAttr(mars, 'colour')[0], 'red');
  assert.ok(cat.getAttr(mars, 'colour_why')[0]?.toLowerCase().includes('iron'));

  const romania = cat.lookup('Romania');
  assert.ok(romania);
  assert.ok(cat.getAttr(romania, 'neighbour').includes('Hungary'));
  const hungary = cat.lookup('Hungary');
  assert.equal(cat.getAttr(hungary, 'landlocked')[0], 'true');
});

test('End-to-end decision-table synthesis with spacy handles exception, replanning, and honest abstention', async () => {
  const synth = await createSynthesizer({ strategy: 'decision-table', nluStrategy: 'spacy', seed: 7 });
  try {
    const s = synth.createSession();

    // Turn 1: self-disclosure
    const t1 = await s.turn('Hi, my name is Ana and I love penguins and astronomy!');
    assert.match(t1.reply, /Ana/);
    assert.equal(s.session.userName, 'Ana');
    assert.ok(s.session.memory.likes.includes('penguin'));

    // Turn 2: class exception + replanning
    const t2 = await s.turn('Can penguins fly?');
    assert.match(t2.reply, /cannot fly/i);
    assert.match(t2.reply, /bird/i);
    assert.ok(t2.circuit.byType('plan.rewrite').length >= 1);

    // Turn 3: unknown entity abstention (zero hallucination)
    const t3 = await s.turn('What do zorgblats eat?');
    assert.match(t3.reply, /zorgblat/i);
    assert.match(t3.reply, /don't have any verified knowledge/i);
  } finally {
    await synth.close();
  }
});

test('Circuit fork isolates hypothetical simulations from main Blackboard', () => {
  const c = Circuit.fromSop('@n1 syntax.nominal head="Earth"');
  const forked = c.fork();
  forked.addWire(forked.makeWire('h1', 'hypo.state', { rings: 'true' }));
  assert.equal(c.byType('hypo.state').length, 0);
  assert.equal(forked.byType('hypo.state').length, 1);
});

test('Closed SOP schemas validate worlds, reject bad keys/joins, and validate live Blackboard circuits via SchemaValidator and sopworld', async () => {
  const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
  const syntaxSchemaPath = fileURLToPath(new URL('../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url));

  const validator = new SchemaValidator([
    p('schemas/w.s2a.dt.schema.sop'),
    p('schemas/w.s2a.casual.schema.sop'),
    p('schemas/w.s2a.blackboard.schema.sop'),
    syntaxSchemaPath,
  ]);

  for (const worldFile of ['knowledge/rules/decision-table/tables.sop', 'knowledge/knowledge/bridges/topics.sop', 'knowledge/rules/discourse/patterns.sop', 'knowledge/knowledge/lexicon/cues.sop']) {
    const res = validator.validate(parseSop(readFileSync(p(worldFile), 'utf8')), { strictUnknownTypes: true });
    assert.equal(res.ok, true, `${worldFile} violations: ${JSON.stringify(res.violations)}`);
  }

  // Negative check: unknown key on closed type & missing dt.group join
  const badRes = validator.validate(parseSop('@bad1 dt.rule name=x group=no_such_group op=foo bogus_key=1'), { strictUnknownTypes: true });
  assert.equal(badRes.ok, false);
  assert.ok(badRes.violations.some((v) => v.kind === 'unknown-key' && v.key === 'bogus_key'));
  assert.ok(badRes.violations.some((v) => v.kind === 'domain' && v.key === 'group'));

  // Cross-check with soplang-words-lib World validator on schemas, static worlds, and a live Blackboard circuit
  const w = new World();
  for (const sf of ['schemas/w.s2a.dt.schema.sop', 'schemas/w.s2a.casual.schema.sop', 'schemas/w.s2a.blackboard.schema.sop']) {
    const lr = w.load(readFileSync(p(sf), 'utf8'));
    assert.equal(lr.ok, true, `${sf} sopworld violations: ${JSON.stringify(lr.violations)}`);
  }
  const slr = w.load(readFileSync(syntaxSchemaPath, 'utf8'));
  assert.equal(slr.ok, true, `syntax schema sopworld violations: ${JSON.stringify(slr.violations)}`);

  for (const wf of ['knowledge/rules/decision-table/tables.sop', 'knowledge/knowledge/bridges/topics.sop', 'knowledge/rules/discourse/patterns.sop', 'knowledge/knowledge/lexicon/cues.sop']) {
    const tr = w.tell(readFileSync(p(wf), 'utf8'));
    assert.equal(tr.ok, true, `${wf} sopworld violations: ${JSON.stringify(tr.violations)}`);
  }

  const synth = await createSynthesizer({ strategy: 'guided-synthesis', nluStrategy: 'spacy', seed: 11 });
  try {
    const s = synth.createSession();
    const t = await s.turn('What if Earth had rings like Saturn?');
    const localCheck = synth.validateCircuit(t.circuit);
    assert.equal(localCheck.ok, true, `Blackboard violations: ${JSON.stringify(localCheck.violations)}`);
    const bbCheck = w.tell(t.circuit.toSop());
    assert.equal(bbCheck.ok, true, `sopworld Blackboard violations: ${JSON.stringify(bbCheck.violations)}`);
  } finally {
    await synth.close();
  }
});

test('demo-chat spell-bridge fixes noisy typos before feeding cleanText to soplang-nlu and synthesizer', async () => {
  const spell = await createSpellBridge({ strategy: 'hybrid' });
  const synth = await createSynthesizer({ strategy: 'guided-synthesis', nluStrategy: 'spacy', seed: 101 });
  try {
    const raw = 'cna pengiuns fly or wyh do tehy have wnigs?';
    const sr = await spell.check(raw);
    assert.equal(sr.changed, true);
    assert.equal(sr.cleanText, 'can penguins fly or why do they have wings?');
    assert.equal(sr.corrections.length, 5);

    assert.equal((await spell.check('waht do pengiuns eat on Mras?')).cleanText, 'what do penguins eat on Mars?');
    assert.equal((await spell.check('tell me abotu Venuss')).cleanText, 'tell me about Venus');
    assert.equal((await spell.check('wich countries boder Rmania?')).cleanText, 'which countries border Romania?');
    assert.equal((await spell.check('hi my naem is Mihai')).cleanText, 'hi my name is Mihai');

    const s = synth.createSession();
    const res = await s.turn(sr.cleanText);
    assert.match(res.reply, /cannot fly/i);
    assert.match(res.reply, /flippers/i);
    const check = synth.validateCircuit(res.circuit);
    assert.equal(check.ok, true, JSON.stringify(check.violations));
  } finally {
    await spell.close();
    await synth.close();
  }
});

test('Lexical binding uses core.word wires (lex.cue) and g_interpret with zero regexes in rewriters/features/strategies/realize', async () => {
  const srcRoot = fileURLToPath(new URL('../src', import.meta.url));
  for (const dir of ['rewriters', 'features', 'strategies', 'realize']) {
    const fullDir = join(srcRoot, dir);
    for (const file of readdirSync(fullDir)) {
      if (!file.endsWith('.mjs')) continue;
      const body = readFileSync(join(fullDir, file), 'utf8');
      assert.equal(body.includes('.test('), false, `Unexpected regex .test( found in ${dir}/${file}`);
    }
  }

  const synth = await createSynthesizer({ strategy: 'guided-synthesis', nluStrategy: 'spacy', seed: 101 });
  try {
    const s = synth.createSession();
    const res = await s.turn('Which countries border Romania?');
    const cues = res.circuit.byType('lex.cue');
    assert.ok(cues.some((c) => attrFirst(c, 'kind') === 'slot' && attrFirst(c, 'value') === 'neighbour'));
    assert.ok(cues.some((c) => attrFirst(c, 'kind') === 'intent' && attrFirst(c, 'value') === 'which'));
    assert.match(res.reply, /Hungary/i);
  } finally {
    await synth.close();
  }
});

test('Ontological ask_def queries resolve country aliases (USA) without river collision and use k.words definitions', async () => {
  const synth = await createSynthesizer({ strategy: 'guided-synthesis', nluStrategy: 'spacy', seed: 101 });
  try {
    const s = synth.createSession();

    const ro = await s.turn('What is Romania?');
    assert.match(ro.reply, /Europe/i);
    assert.match(ro.reply, /Bucharest/i);

    const usa1 = await s.turn('What is USA?');
    assert.match(usa1.reply, /United States/i);
    assert.match(usa1.reply, /North America|Washington/i);
    assert.doesNotMatch(usa1.reply, /Russia|is in Europe/i);

    const usa2 = await s.turn('What is the USA?');
    assert.match(usa2.reply, /United States/i);
    assert.doesNotMatch(usa2.reply, /Russia|is in Europe/i);

    const dem = await s.turn('What is democracy?');
    assert.match(dem.reply, /political|government|people/i);

    const cat = await s.turn('What is a cat?');
    assert.match(cat.reply, /mammal|feline/i);
    assert.doesNotMatch(cat.reply, /^Cat cannot fly/i);
  } finally {
    await synth.close();
  }
});
