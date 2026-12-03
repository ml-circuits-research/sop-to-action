import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { lowerNativeRefinement } from '../../../lowering/src/index.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { resolvePinnedBrowserPack } from '../../../knowledge/src/pinned-browser-pack.mjs';
import { officialNativeCases } from '../../../semantics/eval/native-event-frames/source.mjs';
import { loadNativeDialogues } from '../../../semantics/eval/natural-dialogues/native-inputs.mjs';
import { projectNativeSemanticTurn } from '../../../semantics/src/index.mjs';
import { prepareNativeArtifactStructures, prepareNativeCreativePlans, preserveSemanticGoals } from '../../src/index.mjs';

const knowledge = new URL('../../../../knowledge/', import.meta.url);
const read = path => readFileSync(new URL(path, knowledge));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const windowSource = read('preferences/defaults/semantic-context-window.sop');
const [policy] = parseSop(windowSource.toString('utf8'));
const contextFrames = Number(field(policy, 'frames'));
const sqliteSha256 = 'e6863f127a44797858b098ceaa2a36a87bb62d4a7bc1488fbc5b16e9e628c4ff';
const { values: { 'pack-directory': packDirectory } } = parseArgs({ options: { 'pack-directory': { type: 'string' } } });
const directory = packDirectory && pathToFileURL(resolve(packDirectory) + sep);
const knowledgeStore = openKnowledgeStore({ path: await resolvePinnedBrowserPack(sqliteSha256, directory ? { directory } : undefined) });
const { fixtures, source: official } = officialNativeCases();
const { conversations, provenance: natural } = loadNativeDialogues();
const catalogPath = 'stages/native-creative-planning/catalog.sop';
const catalog = parseSop(read(catalogPath).toString('utf8'));
const catalogIds = new Set(catalog.map(wire => wire.id));
const installedForms = new Set(catalog.filter(wire => wire.type === 'plan.creative_form').map(wire => field(wire, 'head')));
const counts = () => ({
  turns: 0, obligations: 0, artifactPreparations: 0, plannedPreparations: 0, plannedTurns: 0,
  unplannedPreparations: {}, plans: 0, byForm: {}, themeStatus: {}, refinements: {}, invocations: 0, pairedA5: 0,
});
const panels = { all: counts(), official: counts(), natural: counts() };
const bump = (counts, key) => { counts[key] = (counts[key] ?? 0) + 1; };

function checkPath(result, seed, path) {
  const { circuit } = result;
  const obligation = circuit.get(field(seed, 'obligation'));
  const grammar = circuit.get(field(path, 'grammar'));
  const form = circuit.get(field(path, 'form'));
  const artifact = circuit.get(field(seed, 'artifact'));
  assert.equal(field(form, 'head'), field(artifact, 'head').toLowerCase());
  assert.equal(field(form, 'grammar'), grammar.id);
  assert.equal(field(path, 'world_mode'), field(grammar, 'world_mode'));
  assert.equal(field(path, 'event'), field(seed, 'event'));
  assert.equal(field(path, 'obligation'), obligation.id);
  assert.equal(field(path, 'authority'), 'none');
  assert.equal(field(path, 'constraint_status'), 'open');
  assert.deepEqual(attrValues(path, 'qualifier'), attrValues(seed, 'qualifier'));
  assert.deepEqual(attrValues(path, 'owned_constraint'), attrValues(obligation, 'owned_constraint'));
  assert.deepEqual(attrValues(path, 'dependent_relation'), attrValues(obligation, 'dependent_relation'));
  assert.deepEqual(attrValues(path, 'blocker'), attrValues(circuit.get(field(seed, 'refinement')), 'blocker'));
  const steps = attrValues(path, 'transition').map(id => circuit.get(id));
  assert.ok(steps.length);
  let state = field(grammar, 'opening');
  let rank = -Infinity;
  for (const step of steps) {
    assert.equal(field(step, 'grammar'), grammar.id);
    assert.equal(field(step, 'from_state'), state);
    assert.ok(Number(field(step, 'rank')) > rank);
    assert.ok(attrValues(step, 'role').length);
    state = field(step, 'to_state');
    rank = Number(field(step, 'rank'));
  }
  assert.equal(state, field(grammar, 'closing'));

  if (field(path, 'theme_status') === 'open') {
    assert.equal(field(path, 'theme'), undefined);
    assert.equal(field(path, 'theme_relation'), undefined);
  } else {
    const relation = circuit.get(field(path, 'theme_relation'));
    assert.ok(attrValues(seed, 'qualifier').includes(relation.id));
    assert.equal(field(relation, 'from'), artifact.id);
    assert.equal(field(relation, 'to'), field(path, 'theme'));
  }
}

function run(panel, syntax, position, speaker, history) {
  const addresses = new Set(syntax.map(wire => wire.id));
  let id = 'artifact_eval.current';
  while (addresses.has(id)) id += '.next';
  const input = [...syntax, { id, type: 'dialogue.current', attrs: { position: [String(position)], speaker: [speaker] } }];
  const priorFrames = history.slice(Math.max(0, history.length - contextFrames));
  const semantic = projectNativeSemanticTurn(input, { knowledgeStore, priorFrames });
  const a3 = preserveSemanticGoals(semantic.circuit);
  const baseline = prepareNativeArtifactStructures(a3.circuit);
  const result = prepareNativeCreativePlans(a3.circuit);
  assert.deepEqual(result.refinement.circuit.wires, baseline.refinement.circuit.wires);
  assert.deepEqual(result.preparations, baseline.preparations);
  assert.deepEqual(result.circuit.wires.filter(wire => !catalogIds.has(wire.id) && wire.type !== 'plan.native_creative_plan'),
    baseline.circuit.wires);
  const plain = lowerNativeRefinement(baseline.refinement.circuit);
  const enriched = lowerNativeRefinement(result.refinement.circuit);
  for (const slot of ['status', 'receipt', 'invocations', 'destinations', 'dispositions', 'capabilityGaps']) {
    assert.deepEqual(enriched[slot], plain[slot]);
  }
  assert.deepEqual(enriched.circuit.wires, plain.circuit.wires);

  const tallies = [panels.all, panels[panel]];
  const byPreparation = Map.groupBy(result.plans, wire => field(wire, 'preparation'));
  const seeds = new Set(result.preparations.map(wire => wire.id));
  assert.ok([...byPreparation.keys()].every(id => seeds.has(id)));
  for (const counts of tallies) {
    counts.turns++;
    counts.obligations += a3.obligations.length;
    counts.artifactPreparations += result.preparations.length;
    counts.plannedTurns += Number(result.plans.length > 0);
    counts.plans += result.plans.length;
    counts.pairedA5++;
    counts.invocations += enriched.invocations.length;
    for (const row of result.refinement.refinements) bump(counts.refinements, field(row, 'status'));
  }
  for (const seed of result.preparations) {
    const artifact = baseline.circuit.get(field(seed, 'artifact'));
    const head = field(artifact, 'head').toLowerCase();
    const plans = byPreparation.get(seed.id) ?? [];
    for (const path of plans) checkPath(result, seed, path);
    for (const counts of tallies) {
      if (plans.length === 0) {
        bump(counts.unplannedPreparations, installedForms.has(head) ? 'unlicensed_input_or_no_path' : 'unsupported_form');
      } else {
        counts.plannedPreparations++;
        bump(counts.byForm, head);
        bump(counts.themeStatus, field(plans[0], 'theme_status'));
      }
    }
  }
}

try {
  for (const { item } of fixtures) {
    const { syntax, position, speaker } = item.current;
    run('official', syntax, position, speaker, item.prior.map(frame => ({ ...frame, id: item.id + '/m' + frame.position })));
  }
  for (const { key, rows } of conversations) {
    const history = [];
    for (const { position, parse } of rows) {
      const syntax = parseSop(parse.sop ?? '');
      run('natural', syntax, position, 'user', history);
      history.push({ id: key + '/m' + position, position, speaker: 'user', syntax });
    }
  }
} finally {
  knowledgeStore.close();
}
assert.equal(panels.official.turns, 480);
assert.equal(panels.natural.turns, 1358);
assert.equal(panels.all.artifactPreparations, panels.all.plannedPreparations
  + Object.values(panels.all.unplannedPreparations).reduce((sum, count) => sum + count, 0));
console.log(JSON.stringify({
  source: {
    official, natural, sqliteSha256, contextFrames, windowSha256: digest(windowSource),
    methodCatalogSha256: digest(read('stages/native-methods/catalog.sop')),
    preparationRulesSha256: digest(read('stages/native-artifact-preparation/rules.sop')),
    creativeCatalogSha256: digest(read(catalogPath)),
    creativeRulesSha256: digest(read('stages/native-creative-planning/rules.sop')),
    creativeSchemaSha256: digest(read('schema/planning/native-creative-planning.sop')),
  },
  panels,
}, null, 2));
