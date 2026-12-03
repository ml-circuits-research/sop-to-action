import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { browserV1Digest as sqliteSha256, resolvePinnedBrowserPack } from '../../../knowledge/src/pinned-browser-pack.mjs';
import { preserveSemanticGoals, refinePlanningGoals } from '../../../planning/src/index.mjs';
import { projectNativeSemanticTurn } from '../../src/index.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';
import { digest, officialNativeCases } from './source.mjs';

const knowledge = new URL('../../../../knowledge/', import.meta.url);
const read = name => readFileSync(new URL(name, knowledge), 'utf8');
const windowSource = read('preferences/defaults/semantic-context-window.sop');
const window = Number(field(parseSop(windowSource)[0], 'frames'));
const { values: { 'pack-directory': packDirectory } } = parseArgs({ options: { 'pack-directory': { type: 'string' } } });
const directory = packDirectory && pathToFileURL(resolve(packDirectory) + sep);
const { fixtures, source: official } = officialNativeCases();
const { conversations, provenance: natural } = loadNativeDialogues();
const knowledgeStore = openKnowledgeStore({ path: await resolvePinnedBrowserPack(sqliteSha256, directory ? { directory } : undefined) });
const counts = { turns: 0, obligations: 0, requestedAction: 0, qualifiedTurns: 0, qualifiedPorts: 0,
  qualifierReferences: 0, alreadyPresentNativeEdges: 0, frame: {}, creationAndRewrite: {} };
const bump = (map, key) => { map[key] = (map[key] ?? 0) + 1; };
const covers = new Set(['command.create', 'command.rewrite']);

function ablate(wire) {
  if (wire.type !== 'sem.native_event_port' || !Object.hasOwn(wire.attrs, 'qualifier')) return wire;
  const attrs = { ...wire.attrs };
  delete attrs.qualifier;
  return { ...wire, attrs };
}

function run(syntax, position, speaker, history) {
  let id = 'qualifier_audit.current';
  const reserved = new Set(syntax.map(wire => wire.id));
  while (reserved.has(id)) id += '.next';
  const current = { id, type: 'dialogue.current', attrs: { position: [String(position)], speaker: [speaker] } };
  const a2 = projectNativeSemanticTurn([...syntax, current], { knowledgeStore, priorFrames: history.slice(-window) });
  const a3 = preserveSemanticGoals(a2.circuit);
  const a4 = refinePlanningGoals(a3.circuit);
  counts.turns++;
  counts.obligations += a3.obligations.length;
  const qualified = a2.eventPorts.filter(port => attrValues(port, 'qualifier').length);
  if (qualified.length) {
    counts.qualifiedTurns++;
    const baseline = preserveSemanticGoals(a2.circuit.wires.map(ablate));
    const baselineRefinement = refinePlanningGoals(baseline.circuit);
    assert.deepEqual(a3.circuit.wires.map(ablate), baseline.circuit.wires);
    assert.deepEqual(a4.circuit.wires.map(ablate), baselineRefinement.circuit.wires);
    for (const port of qualified) {
      assert.deepEqual(a3.circuit.get(port.id), port);
      counts.qualifiedPorts++;
      const frame = field(a2.circuit.get(field(port, 'event')), 'frame');
      bump(counts.frame, frame);
      for (const edge of attrValues(port, 'qualifier')) {
        assert.equal(field(a3.circuit.get(edge), 'from'), field(port, 'nominal'));
        assert.deepEqual(baseline.circuit.get(edge), a3.circuit.get(edge));
        counts.qualifierReferences++;
        counts.alreadyPresentNativeEdges++;
      }
    }
  }

  const seen = new Set();
  for (const obligation of a3.obligations) {
    if (field(obligation, 'refinement') !== 'requested_action') continue;
    counts.requestedAction++;
    const events = attrValues(obligation, 'event_frame').map(id => a3.circuit.get(id));
    for (const event of events) {
      const frame = field(event, 'frame');
      if (!covers.has(frame)) continue;
      const tally = counts.creationAndRewrite[frame] ??= { turns: 0, obligations: 0, predicates: {}, polarities: {},
        roles: {}, ports: 0, portAttachments: {}, withConstraints: 0, withRolePreferences: 0, qualifiedObligations: 0,
        qualifierReferences: 0, markers: {} };
      if (!seen.has(frame)) tally.turns++;
      seen.add(frame);
      tally.obligations++;
      bump(tally.predicates, field(event, 'predicate').toLowerCase());
      bump(tally.polarities, field(event, 'polarity'));
      tally.withConstraints += Number(attrValues(obligation, 'owned_constraint').length > 0);
      tally.withRolePreferences += Number(attrValues(obligation, 'event_role_preference').length > 0);
      assert.deepEqual(a2.circuit.get(event.id), event);
      let hasQualifiers = false;
      for (const roleId of attrValues(obligation, 'event_role')) {
        const role = a3.circuit.get(roleId);
        if (field(role, 'event') !== event.id) continue;
        assert.deepEqual(a2.circuit.get(roleId), role);
        bump(tally.roles, field(role, 'role') + '/' + field(role, 'status'));
        for (const portId of attrValues(role, 'port')) {
          const port = a3.circuit.get(portId);
          assert.deepEqual(a2.circuit.get(portId), port);
          tally.ports++;
          bump(tally.portAttachments, field(port, 'kind') + '/' + field(port, 'attachment'));
          for (const edge of attrValues(port, 'qualifier')) {
            hasQualifiers = true;
            tally.qualifierReferences++;
            bump(tally.markers, field(a3.circuit.get(edge), 'marker')?.toLowerCase() ?? '(none)');
          }
        }
      }
      tally.qualifiedObligations += Number(hasQualifiers);
    }
  }
}

try {
  for (const { item } of fixtures) {
    const { syntax, position, speaker } = item.current;
    run(syntax, position, speaker, item.prior.map(frame => ({ ...frame, id: item.id + '/m' + frame.position })));
  }
  for (const { key, rows } of conversations) {
    const history = [];
    for (const { position, parse } of rows) {
      const syntax = parseSop(parse.sop ?? '');
      run(syntax, position, 'user', history);
      history.push({ id: key + '/m' + position, position, speaker: 'user', syntax });
    }
  }
} finally {
  knowledgeStore.close();
}
assert.equal(counts.turns, 1838);
console.log(JSON.stringify({
  source: { official, natural, sqliteSha256, window, windowSha256: digest(windowSource),
    qualifierRulesSha256: digest(read('stages/native-event-frames/qualifiers.sop')) },
  counts,
}, null, 2));
