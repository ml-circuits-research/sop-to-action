import assert from 'node:assert/strict';
import test from 'node:test';
import { attrFirst, parseSop } from '../src/core/sop.mjs';
import { executeWireStage } from '../src/core/wire-stages.mjs';
import { compileWireProgram, createSynthesizer } from '../src/runtime/program.mjs';

const topic = 'Cedar Island';
const request = (publication) => `Write a summary of the ${publication} article about ${topic}`;
const simple = '@simple kb.record label="Cedar Island" relation=description value="Cedar Island has a lighthouse." source=simplewiki source_id="https://simple.wikipedia.org/wiki/Cedar_Island"';
const english = '@english kb.record label="Cedar Island" relation=article_text value="Cedar Island is a fictional island. It has a rocky coast.\\n\\nHistory\\n\\nThe island is uninhabited." source=enwiki source_id="https://en.wikipedia.org/wiki/Cedar_Island"';
const other = '@another kb.record label="Cedar Island" relation=article_text value="This text comes from a different publisher." source=other source_id="https://example.org/cedar"';

test('a named Wikipedia summary selects its preferred edition and carries exact record spans', async (t) => {
  const app = await createSynthesizer({ storage: 'memory', records: parseSop([simple, english, other].join('\n')) });
  t.after(() => app.close());
  const session = app.createSession();
  const run = await session.turn(request('Wikipedia'));
  assert.equal(run.meta.status, 'article_summary_lead');
  assert.match(run.reply, /From the opening paragraph of the English Wikipedia article “Cedar Island”/u);
  assert.match(run.reply, /Cedar Island is a fictional island\. It has a rocky coast\./u);
  assert.match(run.reply, /https:\/\/en\.wikipedia\.org\/wiki\/Cedar_Island/u);
  assert.doesNotMatch(run.reply, /lighthouse|History|uninhabited|different publisher/u);
  const evidence = run.circuit.byType('kb.record');
  assert.deepEqual(evidence.map(({ id }) => id), ['english']);
  const text = attrFirst(evidence[0], 'value');
  const spans = run.circuit.byType('cnl.source_span');
  assert.equal(spans.length, 2);
  for (const span of spans) {
    assert.equal(attrFirst(span, 'source'), 'english');
    assert.equal(text.slice(Number(attrFirst(span, 'start')), Number(attrFirst(span, 'end'))), attrFirst(span, 'text'));
  }
  const qa = await session.turn('What is Cedar Island?');
  assert.equal(qa.reply, 'Cedar Island has a lighthouse.');
  assert.deepEqual(qa.circuit.byType('kb.record').map(({ id }) => id), ['simple']);
});

test('an opening extract is explicitly limited to its own edition and never replaces an explicit English edition', async (t) => {
  const app = await createSynthesizer({ storage: 'memory', records: parseSop([simple, other].join('\n')) });
  t.after(() => app.close());
  const session = app.createSession();
  const alternative = await session.turn(request('Wikipedia'));
  assert.equal(alternative.meta.status, 'article_summary_alternative');
  assert.match(alternative.reply, /only an opening extract from the Simple English Wikipedia article/u);
  assert.match(alternative.reply, /https:\/\/simple\.wikipedia\.org\/wiki\/Cedar_Island/u);
  const opening = await session.turn(request('Simple English Wikipedia'));
  assert.equal(opening.meta.status, 'article_summary_opening');
  const missing = await session.turn(request('English Wikipedia'));
  assert.equal(missing.meta.status, 'article_summary_missing');
  assert.doesNotMatch(missing.reply, /Simple English|lighthouse/u);
  const unsupported = await session.turn(request('Britannica'));
  assert.equal(unsupported.meta.status, 'unsupported');
});

test('the botanical probe grounds the complete title and an incomplete comma reading blocks lookup', async (t) => {
  const app = await createSynthesizer({ storage: 'memory', records: parseSop(
    '@wordnet kb.record label="Alliaria petiolata" relation=description value="A plant." source=wordnet31 source_id="urn:fixture"',
  ) });
  t.after(() => app.close());
  const session = app.createSession();
  const prompt = 'Write a summary on Wikipedia article about Alliaria petiolata';
  const run = await session.turn(prompt);
  assert.equal(run.meta.status, 'article_summary_missing');
  assert.match(run.reply, /Wikipedia article “Alliaria petiolata”/u);
  assert.equal(run.circuit.byType('kb.record').length, 0);
  const natural = await session.turn(prompt + ',');
  assert.ok(['article_summary_unverified_title', 'unsupported'].includes(natural.meta.status));
  assert.equal(natural.circuit.byType('tool.article_summary').length, 0);
  assert.equal(natural.circuit.byType('kb.record').length, 0);
  assert.equal(natural.circuit.byType('plan.article_title_unverified').length,
    natural.meta.status === 'article_summary_unverified_title' ? 1 : 0);
});

test('a partial title emitted by the syntax reader cannot select a similarly named article', async (t) => {
  const app = await createSynthesizer({ storage: 'memory', records: parseSop(english) });
  t.after(() => app.close());
  const syntaxSopOverride = [
    '@ask syntax.clause form=imperative verb="Write" complement=$summary',
    '@summary syntax.nominal head="summary" dependent="a"',
    '@source syntax.nominal head="Wikipedia article"',
    '@on syntax.relation from=$summary to=$source marker="on"',
    '@about syntax.relation from=$summary to=$title marker="about"',
    '@title syntax.nominal head="Island" dependent="Cedar"',
  ].join('\n');
  const session = app.createSession();
  for (const [suffix, status] of [
    [' (novel)', 'unsupported'],
    [' in Maine', 'unsupported'],
    ['!', 'article_summary_unverified_title'],
  ]) {
    const run = await session.turn('Write a summary on Wikipedia article about Cedar Island' + suffix, { syntaxSopOverride });
    assert.equal(run.meta.status, status, suffix);
    assert.equal(run.circuit.byType('tool.article_summary').length, 0);
    assert.equal(run.circuit.byType('kb.record').length, 0);
    assert.equal(run.circuit.byType('cnl.source_span').length, 0);
  }
});

test('lowering requires a matched title witness for the same text, source turn and selection', () => {
  const { validator, program: [{ stage, registry, defaults, limits }] } = compileWireProgram(null, 'plan_to_tool');
  const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
  const source = [
    '@turn turn.input text="For Cedar Island"',
    '@other turn.input text="For Cedar Island"',
    '@ask syntax.clause form=imperative verb="Write"',
    '@nominal syntax.nominal head="Island"',
    '@selected syntax.relation from=$ask to=$nominal marker="For"',
    '@crossed syntax.relation from=$ask to=$nominal marker="For"',
    '@boundary turn.lexical_span turn=$turn source=$selected field=marker occurrence=1 first=0 last=0 start=0 end=3 text="For"',
    '@proposal sem.terminal_constituent_query input=$turn input=$boundary turn=$turn boundary=$boundary text="Cedar Island"',
    '@verified sem.terminal_constituent_check query=$proposal status=matched',
    '@goal plan.article_summary clause=$ask selection=$selected title_check=$verified edition=wikipedia label="Cedar Island"',
  ].join('\n');
  const run = text => executeWireStage([...parseSop(text), ...defaults], stage, registry, { schemas, ...limits }).outputs;
  assert.deepEqual(run(source).map(({ type }) => type), ['tool.article_summary']);
  for (const [from, to] of [
    ['status=matched', 'status=unverified'],
    ['selection=$selected', 'selection=$crossed'],
    ['turn=$turn source=$selected', 'turn=$other source=$selected'],
    ['label="Cedar Island"', 'label="Cedar"'],
  ]) {
    assert.deepEqual(run(source.replace(from, to)), [], to);
  }
});
