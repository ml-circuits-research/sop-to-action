import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildWiki } from '../tools/build-wiki.mjs';

const outDir = mkdtempSync(join(tmpdir(), 's2a-wiki-test-'));
const result = await buildWiki({ outDir, alsoIndex: false });

const read = (name) => readFileSync(join(outDir, name), 'utf8');

test('wiki build writes every page and the shared stylesheet', () => {
  const files = readdirSync(outDir).sort();
  for (const expected of [
    'index.html',
    'pipeline.html',
    'schemas.html',
    'strategies.html',
    'strategy-decision-table.html',
    'strategy-beam-kernel.html',
    'strategy-horn-regression.html',
    'strategy-guided-synthesis.html',
    'strategy-episodic-qud.html',
    'tools.html',
    'intents.html',
    'discourse.html',
    'preferences.html',
    'knowledge.html',
    'eval.html',
    'quality.html',
    'roadmap.html',
    'style.css',
  ]) {
    assert.ok(files.includes(expected), `missing ${expected}`);
  }
});

test('every internal link and anchor resolves (the build fails otherwise)', () => {
  assert.deepEqual(result.linkProblems, []);
});

test('schemas page documents every schema file and the key wire types', () => {
  const html = read('schemas.html');
  for (const schema of ['w.s2a.blackboard.schema.sop', 'w.s2a.dt.schema.sop', 'w.s2a.intent.schema.sop', 'w.s2a.op.schema.sop', 'w.s2a.pref.schema.sop']) {
    assert.ok(html.includes(schema), `schemas.html should name ${schema}`);
  }
  for (const anchor of ['id="type-turn.intent"', 'id="type-op.decl"', 'id="type-agent.pref"', 'id="slot-lex.cue-kind"']) {
    assert.ok(html.includes(anchor), `schemas.html should carry ${anchor}`);
  }
});

test('strategy pages contain the rule names of their rule files', () => {
  const dt = read('strategy-decision-table.html');
  for (const rule of ['plan_utility_solve', 'replan_unknown_entity', 'compose_discourse_circuit', 'dispatch_pending_step']) {
    assert.ok(dt.includes(rule), `decision-table page should name the rule ${rule}`);
  }
  const horn = read('strategy-horn-regression.html');
  assert.ok(horn.includes('landlocked_neighbour'), 'horn page should name its rules');
  assert.ok(horn.includes('biological_exception'), 'horn page should name its rules');
  const beam = read('strategy-beam-kernel.html');
  assert.ok(beam.includes('def_causal_context'), 'beam page should name its rules');
});

test('tools page lists every op of the registry with an anchor', () => {
  const html = read('tools.html');
  for (const op of ['lex.bind', 'interpret.intent', 'plan.execute_next_step', 'meta.replan', 'chat.reply']) {
    assert.ok(html.includes(`id="op-${op}"`), `tools.html should anchor op ${op}`);
  }
  assert.equal(html.includes('parity holds'), true, 'tools.html should report op.decl parity');
});

test('intents page lists cue phrases and patterns', () => {
  const html = read('intents.html');
  for (const needle of ['epistemic_check', 'state_pref', 'smalltalk_fallback', 'keep it short']) {
    assert.ok(html.includes(needle), `intents.html should mention ${needle}`);
  }
});

test('hub reports the live numbers it computed', () => {
  const html = read('index.html');
  assert.ok(html.includes('Live statistics'), 'hub should have the stats block');
  assert.ok(html.includes('Registry ops'), 'hub should count ops');
  assert.match(html, /generated at|Generated at/i);
});

test('pages are self-contained: no external stylesheets or scripts', () => {
  for (const file of readdirSync(outDir).filter((name) => name.endsWith('.html'))) {
    const html = readFileSync(join(outDir, file), 'utf8');
    assert.ok(html.includes('href="style.css"'), `${file} should link the shared stylesheet`);
    assert.ok(!/https?:\/\//.test(html.replace(/https?:\/\/www\.w3\.org/g, '')), `${file} should not load remote assets`);
  }
  assert.ok(existsSync(join(outDir, 'style.css')));
});
