import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { lowerNativeRefinement } from '../../../lowering/src/index.mjs';
import { resolvePinnedBrowserPack } from '../../../knowledge/src/pinned-browser-pack.mjs';
import { officialNativeCases } from '../../../semantics/eval/native-event-frames/source.mjs';
import { loadNativeDialogues } from '../../../semantics/eval/natural-dialogues/native-inputs.mjs';
import { projectNativeSemanticTurn } from '../../../semantics/src/index.mjs';
import { prepareNativeArtifactStructures, preserveSemanticGoals } from '../../src/index.mjs';

const knowledge = new URL('../../../../knowledge/', import.meta.url);
const files = [
  'preferences/defaults/semantic-context-window.sop',
  'stages/native-capability-gaps/planning.sop',
  'stages/native-refinement/rules.sop',
  'stages/native-methods/catalog.sop',
  'stages/native-artifact-preparation/rules.sop',
];
const bytes = Object.fromEntries(files.map(path => [path, readFileSync(new URL(path, knowledge))]));
const [windowPolicy] = parseSop(bytes[files[0]].toString('utf8'));
const contextFrames = Number(field(windowPolicy, 'frames'));
const sqliteSha256 = 'a0b650c51936a0e3179e8c52b3ccff51da7b8b55e6c01405d6906e73db38742d';
const { values } = parseArgs({ options: {
  'pack-directory': { type: 'string' }, 'verify-preparation': { type: 'boolean' },
} });
const packDirectory = values['pack-directory'];
const verifyPreparation = values['verify-preparation'];
const preparationFiles = verifyPreparation ? [
  'schema/planning/native-information-preparation.sop',
  'stages/native-information-preparation/rules.sop',
  'stages/native-information-preparation/policy.sop',
] : [];
for (const path of preparationFiles) bytes[path] = readFileSync(new URL(path, knowledge));
const directory = packDirectory && pathToFileURL(resolve(packDirectory) + sep);
const knowledgeStore = openKnowledgeStore({ path: await resolvePinnedBrowserPack(sqliteSha256, directory ? { directory } : undefined) });
const { fixtures, source: official } = officialNativeCases();
const { conversations, provenance: natural } = loadNativeDialogues();

function counts() {
  return {
    turns: 0, obligations: 0, gaps: 0, soleGaps: 0, turnsWithGap: 0,
    goalKinds: {}, effectShapes: {}, questionShapes: {}, sameGoalParameters: {},
    roleShapes: {}, recordReceiptShapes: {}, advisoryMethods: {}, prepared: 0,
    cleanCandidatesForInformationPreparation: {},
    ...(verifyPreparation ? { informationPreparation: {
      total: 0, turns: 0, withMethodGap: 0, withNoMethodGap: 0, soleMethodGap: 0,
      withAdditionalBlocker: 0, withOwnedConstraint: 0, unchangedLowering: 0, byDemand: {}, byOriginalStatus: {},
    } } : {}),
  };
}

const panels = { all: counts(), official: counts(), natural: counts() };
const linked = (circuit, wire, slot) => attrValues(wire, slot).map(id => {
  const target = circuit.get(id);
  assert.ok(target, 'unresolved diagnostic reference: ' + id);
  return target;
});
const tag = (wire, ...slots) => slots.map(slot => field(wire, slot) ?? 'absent').join(':');
const setKey = tokens => [...new Set(tokens)].sort().join(' + ') || 'none';

function observe(table, key, sole) {
  const row = table[key] ??= { all: 0, sole: 0 };
  row.all++;
  row.sole += Number(sole);
}

function auditGap(counts, circuit, gap, candidates, preparations) {
  const obligation = circuit.get(field(gap, 'obligation'));
  const candidate = circuit.get(field(gap, 'candidate'));
  const goal = field(obligation, 'goal');
  const goalKind = field(obligation, 'refinement');
  const sole = attrValues(gap, 'other_blocker').length === 0;
  const effects = linked(circuit, gap, 'effect_candidate');
  const parameters = linked(circuit, gap, 'parameter');
  const demands = parameters.filter(wire => wire.type === 'sem.information_demand');
  const roleEvidence = parameters.filter(wire => wire.type === 'sem.native_event_role');
  const constraint = attrValues(obligation, 'owned_constraint').length ? 'constraint_present' : 'no_owned_constraint';
  const effectFrames = setKey(effects.map(wire => wire.type + ':' + tag(wire, 'frame')));
  const prep = preparations.get(obligation.id) ?? [];
  counts.gaps++;
  counts.soleGaps += Number(sole);
  observe(counts.goalKinds, goalKind, sole);
  observe(counts.effectShapes, goalKind + ' | ' + effectFrames, sole);
  observe(counts.sameGoalParameters, goalKind + ' | ' + setKey(parameters.map(wire => wire.type)), sole);
  const methodShapes = (candidates.get(obligation.id) ?? []).map(wire => tag(wire, 'result_kind', 'status'));
  observe(counts.advisoryMethods, goalKind + ' | ' + setKey(methodShapes), sole);
  counts.prepared += Number(prep.length > 0);

  for (const effect of effects.filter(wire => wire.type === 'sem.native_event_frame')) {
    const roles = roleEvidence.filter(role => field(role, 'event') === effect.id);
    observe(counts.roleShapes, [tag(effect, 'frame', 'form', 'polarity'), setKey(roles.map(role => tag(role, 'role', 'status'))), constraint].join(' | '), sole);
  }
  if (attrValues(obligation, 'record_directive').length) {
    const receipts = linked(circuit, obligation, 'record_receipt').map(wire => tag(wire, 'status'));
    observe(counts.recordReceiptShapes, effectFrames + ' | ' + setKey(receipts), sole);
  }
  if (goalKind === 'information_question') {
    const matrixDemands = demands.filter(wire => field(wire, 'scope') === 'matrix');
    const demandKinds = setKey(demands.map(wire => tag(wire, 'scope', 'kind')));
    observe(counts.questionShapes, [tag(candidate, 'form'), demandKinds, 'matrix=' + matrixDemands.length, constraint].join(' | '), sole);

    if (sole && field(candidate, 'form') === 'interrogative' && matrixDemands.length === 1) {
      const [demand] = matrixDemands;
      assert.equal(field(demand, 'goal'), goal);
      assert.equal(field(demand, 'clause'), field(obligation, 'clause'));
      const owner = circuit.get(field(demand, 'owner'));
      assert.ok(owner);
      observe(counts.cleanCandidatesForInformationPreparation,
        [tag(demand, 'kind'), tag(demand, 'port'), owner.type, constraint].join(' | '), sole);
    }
  }
}

function auditPreparation(circuit, refinement) {
  const prepared = refinement.informationPreparations;
  const ids = new Set(prepared.map(wire => wire.id));
  const plain = lowerNativeRefinement(circuit.wires.filter(wire => !ids.has(wire.id)));
  const enriched = lowerNativeRefinement(circuit);
  assert.equal(enriched.status, plain.status);
  for (const slot of ['invocations', 'destinations', 'dispositions', 'capabilityGaps']) {
    assert.deepEqual(enriched[slot], plain[slot]);
  }
}

function run(panel, syntax, position, speaker, history) {
  const addresses = new Set(syntax.map(wire => wire.id));
  let id = 'next_method_audit.current';
  while (addresses.has(id)) id += '.next';
  const input = [...syntax, { id, type: 'dialogue.current', attrs: { position: [String(position)], speaker: [speaker] } }];
  const priorFrames = history.slice(history.length - Math.min(history.length, contextFrames));
  const a2 = projectNativeSemanticTurn(input, { knowledgeStore, priorFrames });
  const a3 = preserveSemanticGoals(a2.circuit);
  const { circuit, refinement, preparations } = prepareNativeArtifactStructures(a3.circuit);
  const candidates = Map.groupBy(circuit.byType('plan.native_method_candidate'), wire => field(wire, 'obligation'));
  const prepared = Map.groupBy(preparations, wire => field(wire, 'obligation'));
  const blockers = refinement.circuit.byType('plan.refinement_blocker').filter(wire => field(wire, 'reason') === 'method_missing');
  assert.deepEqual(refinement.capabilityGaps.map(wire => field(wire, 'blocker')).sort(), blockers.map(wire => wire.id).sort());
  const informationPreparations = refinement.informationPreparations ?? [];
  if (verifyPreparation && informationPreparations.length) auditPreparation(refinement.circuit, refinement);
  const gapByRefinement = new Map(refinement.capabilityGaps.map(wire => [field(wire, 'refinement'), wire]));
  for (const counts of [panels[panel], panels.all]) {
    counts.turns++;
    counts.obligations += a3.obligations.length;
    counts.turnsWithGap += Number(refinement.capabilityGaps.length > 0);
    for (const gap of refinement.capabilityGaps) {
      auditGap(counts, circuit, gap, candidates, prepared);
    }
    if (verifyPreparation && informationPreparations.length) {
      const stats = counts.informationPreparation;
      stats.turns++;
      stats.unchangedLowering++;
      for (const preparation of informationPreparations) {
        const prior = circuit.get(field(preparation, 'refinement'));
        const gap = gapByRefinement.get(prior.id);
        const sole = gap && attrValues(gap, 'other_blocker').length === 0;
        const hasOrdinaryBlocker = attrValues(prior, 'blocker').length > Number(Boolean(gap));
        stats.total++;
        stats.withMethodGap += Number(Boolean(gap));
        stats.withNoMethodGap += Number(!gap);
        stats.soleMethodGap += Number(Boolean(sole));
        stats.withAdditionalBlocker += Number(hasOrdinaryBlocker);
        stats.withOwnedConstraint += Number(attrValues(preparation, 'owned_constraint').length > 0);
        observe(stats.byDemand, field(preparation, 'demand_kind'), Boolean(sole));
        observe(stats.byOriginalStatus, field(prior, 'status'), Boolean(sole));
        assert.equal(field(preparation, 'authority'), 'none');
        assert.deepEqual(attrValues(preparation, 'blocker'), attrValues(prior, 'blocker'));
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
for (const panel of Object.values(panels)) {
  for (const [name, rows] of Object.entries(panel)) {
    if (typeof rows !== 'number' && name !== 'informationPreparation') {
      panel[name] = Object.fromEntries(Object.entries(rows).sort(([a, x], [b, y]) =>
        y.sole - x.sole || y.all - x.all || a.localeCompare(b)));
    }
  }
}
console.log(JSON.stringify({
  source: {
    official, natural, sqliteSha256, contextFrames,
    sopSha256: Object.fromEntries(Object.entries(bytes).map(([name, source]) =>
      [name, createHash('sha256').update(source).digest('hex')])),
  },
  panels,
}, null, 2));
