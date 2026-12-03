import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { resolvePinnedBrowserPack } from '../../../knowledge/src/pinned-browser-pack.mjs';
import { officialNativeCases } from '../../../semantics/eval/native-event-frames/source.mjs';
import { loadNativeDialogues } from '../../../semantics/eval/natural-dialogues/native-inputs.mjs';
import { projectNativeSemanticTurn } from '../../../semantics/src/index.mjs';
import { instantiateNativeMethods, preserveSemanticGoals, refinePlanningGoals } from '../../src/index.mjs';

const knowledge = new URL('../../../../knowledge/', import.meta.url);
const read = path => readFileSync(new URL(path, knowledge), 'utf8');
const windowSource = read('preferences/defaults/semantic-context-window.sop');
const [windowPolicy] = parseSop(windowSource);
const contextFrames = Number(field(windowPolicy, 'frames'));
const proposalSource = readFileSync(new URL('proposal.sop', import.meta.url), 'utf8');
const proposal = parseSop(proposalSource);
const proposedIds = new Set(proposal.map(wire => wire.id));
const proposedMethodIds = new Set(proposal.filter(wire => wire.type === 'plan.native_method_declaration').map(wire => wire.id));
const installed = parseSop(read('stages/native-methods/catalog.sop'));
const baselineCatalog = installed.filter(wire => !proposedIds.has(wire.id));
const afterCatalog = [...baselineCatalog, ...proposal];
const present = installed.filter(wire => proposedIds.has(wire.id));
if (present.length) assert.deepEqual(present, proposal, 'Installed declarations differ from the audited proposal');

const sqliteSha256 = 'e6863f127a44797858b098ceaa2a36a87bb62d4a7bc1488fbc5b16e9e628c4ff';
const { values: { 'pack-directory': packDirectory } } = parseArgs({ options: { 'pack-directory': { type: 'string' } } });
const directory = packDirectory && pathToFileURL(resolve(packDirectory) + sep);
const knowledgeStore = openKnowledgeStore({ path: await resolvePinnedBrowserPack(sqliteSha256, directory ? { directory } : undefined) });
const { fixtures, source: official } = officialNativeCases();
const { conversations, provenance: natural } = loadNativeDialogues();
const counts = () => ({
  turns: 0, obligations: 0, ordinaryRefinement: {}, baselineCandidates: {}, expandedCandidates: {},
  newTurnsWithCandidate: 0, newTurnsWithEligibleCandidate: 0, newObligationsWithCandidate: 0,
  newObligationsWithEligibleCandidate: 0, newEligibleOnSoleMissingMethod: 0,
  newMethodStatuses: {}, newBindingStatuses: {}, newBlockers: {},
});
const panels = { all: counts(), official: counts(), natural: counts() };
const bump = (map, key) => { map[key] = (map[key] ?? 0) + 1; };
const observe = (map, group, value) => bump(map[group] ??= {}, value);
const forMethod = (result, wire, slot) => attrValues(wire, slot).map(id => result.circuit.get(id));

function run(panel, syntax, position, speaker, history) {
  const addresses = new Set(syntax.map(wire => wire.id));
  let id = 'service_method_preparation.current';
  while (addresses.has(id)) id += '.next';
  const input = [...syntax, { id, type: 'dialogue.current', attrs: { position: [String(position)], speaker: [speaker] } }];
  const priorFrames = history.slice(history.length - Math.min(history.length, contextFrames));
  const a2 = projectNativeSemanticTurn(input, { knowledgeStore, priorFrames });
  const a3 = preserveSemanticGoals(a2.circuit);
  const original = structuredClone(a3.circuit.wires);
  const before = instantiateNativeMethods(a3.circuit, { catalog: baselineCatalog });
  const after = instantiateNativeMethods(a3.circuit, { catalog: afterCatalog });
  for (const result of [before, after]) {
    assert.deepEqual(result.circuit.wires.slice(0, original.length), original);
    assert.ok(result.candidates.every(wire => field(wire, 'authority') === 'none'));
    assert.ok(result.circuit.wires.slice(original.length).every(wire => !/^(?:tool|exec|lower)\./u.test(wire.type)));
  }
  assert.deepEqual(a3.circuit.wires, original);
  assert.deepEqual(after.candidates.filter(wire => !proposedMethodIds.has(field(wire, 'method'))), before.candidates);
  assert.deepEqual(after.bindings.filter(wire => !proposedIds.has(field(wire, 'parameter'))), before.bindings);
  assert.deepEqual(after.blockers.filter(wire => !proposedMethodIds.has(field(wire, 'method'))), before.blockers);
  const a4 = refinePlanningGoals(a3.circuit);
  const refByOwner = new Map(a4.refinements.map(wire => [field(wire, 'obligation'), wire]));
  const added = after.candidates.filter(wire => proposedMethodIds.has(field(wire, 'method')));
  const eligible = added.filter(wire => field(wire, 'status') === 'eligible');
  if (present.length && added.length) {
    const actual = instantiateNativeMethods(a3.circuit);
    assert.deepEqual(actual.circuit.wires, after.circuit.wires);
  }
  const owners = new Set(added.map(wire => field(wire, 'obligation')));
  const eligibleOwners = new Set(eligible.map(wire => field(wire, 'obligation')));
  assert.ok(added.every(wire => refByOwner.has(field(wire, 'obligation'))));
  for (const wire of eligible) {
    const bindings = forMethod(after, wire, 'binding');
    assert.ok(bindings.every(binding => field(binding, 'status') === 'bound'
      && field(binding, 'obligation') === field(wire, 'obligation')
      && field(binding, 'event') === field(wire, 'event')
      && after.circuit.get(field(binding, 'nominal')).type === 'syntax.nominal'));
  }
  for (const report of [panels[panel], panels.all]) {
    report.turns++;
    report.obligations += a3.obligations.length;
    report.newTurnsWithCandidate += Number(added.length > 0);
    report.newTurnsWithEligibleCandidate += Number(eligible.length > 0);
    report.newObligationsWithCandidate += owners.size;
    report.newObligationsWithEligibleCandidate += eligibleOwners.size;
    const soleGaps = new Set(a4.capabilityGaps.filter(wire => attrValues(wire, 'other_blocker').length === 0)
      .map(wire => field(wire, 'obligation')));
    report.newEligibleOnSoleMissingMethod += [...eligibleOwners].filter(owner => soleGaps.has(owner)).length;
    for (const wire of a4.refinements) bump(report.ordinaryRefinement, field(wire, 'status'));
    for (const wire of before.candidates) bump(report.baselineCandidates, field(wire, 'status'));
    for (const wire of after.candidates) bump(report.expandedCandidates, field(wire, 'status'));
    for (const wire of added) {
      const method = field(wire, 'method');
      observe(report.newMethodStatuses, method, field(wire, 'status'));
      for (const binding of forMethod(after, wire, 'binding')) observe(report.newBindingStatuses, method, field(binding, 'status'));
      for (const blocker of forMethod(after, wire, 'blocker')) observe(report.newBlockers, method, field(blocker, 'reason'));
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
const digest = value => createHash('sha256').update(value).digest('hex');
console.log(JSON.stringify({
  source: {
    official, natural, sqliteSha256, contextFrames, windowSha256: digest(windowSource),
    baselineCatalogSha256: digest(JSON.stringify(baselineCatalog)),
    proposalSha256: digest(proposalSource), rulesSha256: digest(read('stages/native-methods/rules.sop')),
  },
  panels,
}, null, 2));
