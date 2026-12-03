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
import { prepareNativeArtifactStructures, preserveSemanticGoals } from '../../src/index.mjs';

const knowledge = new URL('../../../../knowledge/', import.meta.url);
const read = path => readFileSync(new URL(path, knowledge));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const windowSource = read('preferences/defaults/semantic-context-window.sop');
const [policy] = parseSop(windowSource.toString('utf8'));
const contextFrames = Number(field(policy, 'frames'));
const sqliteSha256 = '05e6c7559baeb6b21e18178c8a3953f785fdd6ad87789107dffb6c929b4f1ce1';
const { values: { 'pack-directory': packDirectory } } = parseArgs({ options: { 'pack-directory': { type: 'string' } } });
const directory = packDirectory && pathToFileURL(resolve(packDirectory) + sep);
const knowledgeStore = openKnowledgeStore({ path: await resolvePinnedBrowserPack(sqliteSha256, directory ? { directory } : undefined) });
const { fixtures, source: official } = officialNativeCases();
const { conversations, provenance: natural } = loadNativeDialogues();
const counts = () => ({
  turns: 0, soleMethodGap: 0, creationObligations: 0, themeStatus: {}, advisoryStatus: {},
  advisoryBlockers: {}, prepared: 0, preparedInSoleMethodGap: 0, preparedByOrdinaryStatus: {}, withQualifier: 0, qualifiers: 0,
});
const panels = { all: counts(), official: counts(), natural: counts() };
const bump = (counts, key) => { counts[key] = (counts[key] ?? 0) + 1; };

function run(panel, syntax, position, speaker, history) {
  const addresses = new Set(syntax.map(wire => wire.id));
  let id = 'artifact_eval.current';
  while (addresses.has(id)) id += '.next';
  const input = [...syntax, { id, type: 'dialogue.current', attrs: { position: [String(position)], speaker: [speaker] } }];
  const priorFrames = history.slice(Math.max(0, history.length - contextFrames));
  const semantic = projectNativeSemanticTurn(input, { knowledgeStore, priorFrames });
  const a3 = preserveSemanticGoals(semantic.circuit);
  const { circuit, refinement, preparations } = prepareNativeArtifactStructures(a3.circuit);
  const tallies = [panels.all, panels[panel]];
  for (const counts of tallies) counts.turns++;
  const candidates = Map.groupBy(circuit.byType('plan.native_method_candidate'), wire => field(wire, 'obligation'));
  const byRefinement = Map.groupBy(preparations, wire => field(wire, 'refinement'));
  for (const seed of preparations) {
    const row = refinement.circuit.get(field(seed, 'refinement'));
    assert.equal(field(seed, 'authority'), 'none');
    assert.equal(field(circuit.get(field(seed, 'port')), 'nominal'), field(seed, 'artifact'));
    assert.equal(field(seed, 'obligation'), field(row, 'obligation'));
    const qualifiers = attrValues(seed, 'qualifier').length;
    for (const counts of tallies) {
      counts.prepared++;
      bump(counts.preparedByOrdinaryStatus, field(row, 'status'));
      counts.withQualifier += Number(qualifiers > 0);
      counts.qualifiers += qualifiers;
    }
  }
  for (const row of refinement.refinements) {
    const blockers = attrValues(row, 'blocker').map(id => circuit.get(id));
    if (!blockers.length || blockers.some(wire => field(wire, 'reason') !== 'method_missing')) continue;
    for (const counts of tallies) counts.soleMethodGap++;
    const obligation = circuit.get(field(row, 'obligation'));
    if (field(obligation, 'refinement') !== 'requested_action') continue;
    const events = attrValues(obligation, 'event_frame').map(id => circuit.get(id));
    const creation = events.filter(wire => field(wire, 'frame') === 'command.create');
    if (!creation.length) continue;
    const theme = attrValues(obligation, 'event_role').map(id => circuit.get(id)).filter(wire =>
      creation.some(frame => frame.id === field(wire, 'event')) && field(wire, 'role') === 'theme');
    const proposed = candidates.get(obligation.id) ?? [];
    const seeds = byRefinement.get(row.id) ?? [];
    for (const counts of tallies) {
      counts.creationObligations++;
      bump(counts.themeStatus, theme.map(wire => field(wire, 'status')).sort().join(' + ') || 'absent');
      bump(counts.advisoryStatus, proposed.map(wire => field(wire, 'status')).sort().join(' + ') || 'absent');
      for (const candidate of proposed) {
        for (const blocker of attrValues(candidate, 'blocker')) bump(counts.advisoryBlockers, field(circuit.get(blocker), 'reason'));
      }
      counts.preparedInSoleMethodGap += seeds.length;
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
console.log(JSON.stringify({
  source: {
    official, natural, sqliteSha256, contextFrames, windowSha256: digest(windowSource),
    methodCatalogSha256: digest(read('stages/native-methods/catalog.sop')),
    preparationRulesSha256: digest(read('stages/native-artifact-preparation/rules.sop')),
  },
  panels,
}, null, 2));
