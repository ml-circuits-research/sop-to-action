import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Circuit } from '../src/core/circuit.mjs';
import { createRng } from '../src/core/rng.mjs';
import { attrFirst, attrValues } from '../src/core/sop.mjs';
import { KnowledgeCatalog } from '../src/knowledge/catalog.mjs';
import { DiscourseRealizer } from '../src/realize/realizer.mjs';
import { createRewriterRegistry } from '../src/rewriters/index.mjs';
import {
  loadGoalData,
  loadOpCapabilities,
  opGoalSynthesize,
  opPlanRefineNext,
} from '../src/rewriters/planner.mjs';
import { EpisodicQudStrategy } from '../src/strategies/episodic-qud.mjs';
import { assertPlanCapabilities, checkPlanCapabilities } from '../src/index.mjs';

const p = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const OPS_FILE = p('knowledge/tools/ops.sop');
const MAPS_FILE = p('knowledge/rules/plan/goal-maps.sop');
const TEMPLATES_FILE = p('knowledge/rules/plan/templates.sop');

function tempCopy(dir, name, source, mutate) {
  const file = join(dir, name);
  const text = readFileSync(source, 'utf8');
  writeFileSync(file, mutate ? mutate(text) : text, 'utf8');
  return file;
}

// =============================================================================
// Gate 2 — startup loudness: the parity check FAILS on incomplete capability data
// =============================================================================

test('the shipped capability data is total: every op tagged, every requirement owned or declared', () => {
  const check = checkPlanCapabilities();
  assert.equal(check.ok, true, check.message);
  // The closed vocabulary is the schema's `provides` enum, and the intent kinds are the schema's
  // `turn.intent.kind` enum — both read from the schemas, never mirrored in JS.
  assert.ok(check.vocabulary.includes('translate_text'));
  assert.ok(check.intentKinds.includes('translate'));
  assert.deepEqual(check.unmapped, []);
  assert.deepEqual(check.untagged, []);
  assert.doesNotThrow(() => assertPlanCapabilities());
});

test('b1 — an op decl without a provides tag fails the startup check, loudly', () => {
  const dir = mkdtempSync(join(tmpdir(), 's2a-plan-caps-'));
  try {
    const opsFile = tempCopy(dir, 'ops.sop', OPS_FILE, (text) => `${text}\n@op.untagged op.decl name=extra.thing phase=solve pure=true reads=core.word summary="declares no capability"\n`);
    const check = checkPlanCapabilities({ opsFile });
    assert.equal(check.ok, false);
    assert.deepEqual(check.untagged, ['extra.thing']);
    assert.match(check.message, /ops without any provides capability tag.*extra\.thing/);
    assert.throws(() => assertPlanCapabilities({ opsFile }), /plan capability parity check failed/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('b2 — a template requiring a capability no op provides fails unless it declares unsatisfiable=', () => {
  const dir = mkdtempSync(join(tmpdir(), 's2a-plan-caps-'));
  try {
    // The shipped translate template owns that declaration; without it the requirement is a lie.
    const bare = tempCopy(dir, 'templates-bare.sop', TEMPLATES_FILE, (text) => text.replace(/\s+unsatisfiable="[^"]*"/g, ''));
    const failing = checkPlanCapabilities({ templatesFile: bare });
    assert.equal(failing.ok, false);
    assert.ok(failing.unprovided.some((line) => /translate_task requires translate_text/.test(line)),
      JSON.stringify(failing.unprovided));
    assert.match(failing.message, /declare unsatisfiable=<reason>/);

    // The SAME requirement with the declaration is accepted: that declaration is the honest data.
    const declared = tempCopy(dir, 'templates-declared.sop', TEMPLATES_FILE, (text) => text
      .replace(/\s+unsatisfiable="[^"]*"/g, '')
      .replace(/(@pt\.translate[^\n]*)/, '$1 unsatisfiable="no translate op"'));
    const passing = checkPlanCapabilities({ templatesFile: declared });
    assert.equal(passing.ok, true, passing.message);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('b3 — an intent kind with no goal.map row fails; so does a row naming an unknown kind', () => {
  const dir = mkdtempSync(join(tmpdir(), 's2a-plan-caps-'));
  try {
    // Drop every row that could own `translate`: no row, no goal, no answer — a silent hole.
    const unmapped = tempCopy(dir, 'maps-hole.sop', MAPS_FILE, (text) => text
      .split('\n')
      .filter((line) => !/^@gm\.translate\b/.test(line))
      .join('\n'));
    const failing = checkPlanCapabilities({ mapsFile: unmapped });
    assert.equal(failing.ok, false);
    assert.ok(failing.unmapped.includes('translate'), JSON.stringify(failing.unmapped));
    assert.match(failing.message, /intent kinds without a goal\.map row/);

    const typo = tempCopy(dir, 'maps-typo.sop', MAPS_FILE, (text) => text
      .replace('for_intent=translate ', 'for_intent=translation '));
    const typed = checkPlanCapabilities({ mapsFile: typo });
    assert.equal(typed.ok, false);
    assert.match(typed.message, /intent kinds the schema does not allow: translation \(goal_translate\)/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// =============================================================================
// Gate 3 — the enumeration is DERIVED: one extra tagged op changes the answer
// =============================================================================

function translateTurn() {
  const circuit = new Circuit();
  circuit.addWire(circuit.makeWire('tm1', 'turn.meta', { assimilated: 'true' }, { assimilated: 'boolean' }));
  circuit.addWire(circuit.makeWire('ti1', 'turn.intent', { kind: 'translate' }, { kind: 'atom' }));
  return circuit;
}

function planCtx(opCapabilities) {
  return {
    text: 'translate this into French: good morning',
    session: {},
    rng: createRng(11),
    opCapabilities,
    goalData: loadGoalData(),
    rewriters: createRewriterRegistry(),
  };
}

async function planTranslate(opCapabilities) {
  const circuit = translateTurn();
  const ctx = planCtx(opCapabilities);
  const synthesized = await opGoalSynthesize({ circuit, ctx, wave: 0, args: {} });
  const expanded = await opPlanRefineNext({ circuit, ctx, wave: 1, args: {} });
  return { circuit, synthesized, expanded };
}

test('the honest gap is derived: adding one tagged op changes the answer, the pattern untouched', async () => {
  const withoutOp = await planTranslate(loadOpCapabilities());
  assert.equal(withoutOp.synthesized.synthesized, true);
  const blockedStep = withoutOp.circuit.byType('plan.step')[0];
  assert.equal(attrFirst(blockedStep, 'status'), 'blocked');
  const gap = withoutOp.circuit.byType('plan.gap')[0];
  assert.ok(gap, 'no op provides translate_text, so the plan must publish the gap');
  assert.deepEqual(attrValues(gap, 'requires'), ['translate_text']);
  assert.equal(attrFirst(gap, 'capability'), 'translate');
  assert.ok(attrValues(gap, 'alternatives').length, 'the enumeration must be derived from the scan');
  assert.ok(attrValues(gap, 'nearest').includes('transform.summarize'));

  // The SAME plan data, the SAME code, ONE extra op.decl: the gap disappears and the step names it.
  const dir = mkdtempSync(join(tmpdir(), 's2a-plan-caps-'));
  try {
    const opsFile = tempCopy(dir, 'ops.sop', OPS_FILE, (text) => `${text}\n@op.text.translate op.decl name=text.translate phase=solve pure=true reads=core.word writes=chat.reply provides=translate_text priority=70 summary="Translates the payload"\n`);
    const withOp = await planTranslate(loadOpCapabilities({ opsFile }));
    assert.equal(withOp.circuit.byType('plan.gap').length, 0, 'a provided capability needs no gap');
    const step = withOp.circuit.byType('plan.step')[0];
    assert.equal(attrFirst(step, 'cap'), 'text.translate', 'the chosen op NAME is written on the step');
    assert.notEqual(attrFirst(step, 'status'), 'blocked');
    assert.equal(attrFirst(withOp.circuit.byType('plan.goal')[0], 'status'), 'solving');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the enumeration a blocked plan publishes is the words the reply will name', async () => {
  const { circuit } = await planTranslate(loadOpCapabilities());
  const gap = circuit.byType('plan.gap')[0];
  const alternatives = attrValues(gap, 'alternatives').map(String);
  // Derived, not authored: each alternative is the capability words of a nearest op (the trailing
  // `text` of `summarize_text`/`proofread_text` is dropped by the one shared rule).
  assert.ok(alternatives.includes('summarize'), JSON.stringify(alternatives));
  assert.ok(alternatives.includes('proofread'), JSON.stringify(alternatives));
  assert.ok(!alternatives.includes('translate'), 'the missing capability is not offered as an alternative');
});

test('episodic fallback executes a shared request plan once', async () => {
  const circuit = Circuit.fromSop(`@tm1 turn.meta bound=true assimilated=true
@lc1 lex.cue kind=intent value=request_proofread token=proofread means=proofread
@ti1 turn.intent kind=proofread source=$lc1`);
  const catalog = new KnowledgeCatalog();
  try {
    const ctx = {
      ...planCtx(loadOpCapabilities()),
      text: 'Proofread this: i am here',
      session: { focus: [], history: [], said: [], memory: { likes: [], facts: [] } },
      catalog,
      realizer: new DiscourseRealizer([p('knowledge/rules/discourse/patterns.sop')]),
    };
    const proofread = ctx.rewriters['text.proofread'];
    let executions = 0;
    ctx.rewriters['text.proofread'] = (input) => {
      executions += 1;
      return proofread(input);
    };
    opGoalSynthesize({ circuit, ctx, wave: 0 });
    opPlanRefineNext({ circuit, ctx, wave: 0 });

    const result = await new EpisodicQudStrategy().run(circuit, ctx);

    assert.equal(executions, 1);
    assert.equal(result.meta.strategy, 'episodic-qud');
    assert.deepEqual(result.circuit.byType('plan.goal').map((goal) => goal.id), ['pg1']);
    assert.equal(attrFirst(result.circuit.byType('plan.step')[0], 'status'), 'done');
    assert.match(attrFirst(result.circuit.get('reply1'), 'text'), /I am here\./);
  } finally {
    catalog.close();
  }
});
