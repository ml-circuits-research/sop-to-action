import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { browserV1Digest, resolvePinnedBrowserPack } from '../../../knowledge/src/pinned-browser-pack.mjs';
import { admittedA2, officialNativeCases } from '../native-event-frames/source.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';
import { interpretSemanticGoals, projectNativeRecordEvidence } from '../../src/index.mjs';

const knowledge = name => parseSop(readFileSync(new URL('../../../../knowledge/' + name + '.sop', import.meta.url), 'utf8'));
const [context] = knowledge('preferences/defaults/semantic-context-window');
const window = Number(field(context, 'frames'));
const { values } = parseArgs({ options: { 'whole-topics': { type: 'boolean' } } });
const wholeTopics = values['whole-topics'] ?? false;
const withoutWhole = wire => {
  const { topic_assembly, ...attrs } = wire.attrs;
  return { ...wire, attrs };
};
const declarationTypes = new Set([
  'sem.native_record_frame', 'sem.native_record_policy', 'sem.native_record_directive_frame',
  'sem.native_record_directive_policy', 'sem.native_record_topic_port',
]);
const fullCatalog = knowledge('stages/native-record-evidence/catalog').filter(wire => declarationTypes.has(wire.type));
const directiveCatalog = fullCatalog.map(withoutWhole);
const questionDeclarations = new Set(['sem.native_record_frame', 'sem.native_record_policy']);
const previousCatalog = directiveCatalog.filter(wire => questionDeclarations.has(wire.type));
const copularVerbs = new Set(previousCatalog.filter(wire => wire.type === 'sem.native_record_frame')
  .flatMap(wire => attrValues(wire, 'verb')).map(verb => verb.toLowerCase()));
const { conversations, provenance } = loadNativeDialogues();
const { fixtures, source: official } = officialNativeCases();
const counts = () => ({
  turns: 0, goals: 0, priorScopes: 0, priorRecords: 0, priorProofs: 0, priorUnscoped: {},
  directiveTurns: 0, directiveScopes: 0, directiveRequests: 0, directiveRecordTurns: 0, directiveProofs: 0,
  directivePorts: {}, directiveStatuses: {},
  interrogativeDemandKinds: {}, interrogativePredicates: {}, interrogativePortShapes: {}, cleanCopularValueTopics: {},
});
const wholeCounts = () => ({
  turns: 0, newScopeTurns: 0, newScopes: 0, newRequests: 0, newProofTurns: 0, newProofs: 0,
  newRequestStatuses: {}, priorScopes: 0, priorProofs: 0, topics: {},
});
const cohortCounts = wholeTopics ? wholeCounts : counts;
const cohorts = { natural: cohortCounts(), official: cohortCounts() };
const bump = (table, key) => { table[key] = (table[key] ?? 0) + 1; };
const knowledgeStore = openKnowledgeStore({ path: await resolvePinnedBrowserPack(browserV1Digest) });

function auditUnscopedInterrogative(circuit, goal, clause, counts) {
  const subject = attrValues(clause, 'subject');
  const complement = attrValues(clause, 'complement');
  const modifiers = attrValues(clause, 'modifier');
  const predicate = field(clause, 'verb')?.toLowerCase() ?? '(missing)';
  const demands = circuit.byType('sem.information_demand').filter(wire => field(wire, 'goal') === goal.id);
  bump(counts.interrogativeDemandKinds, demands.map(wire => field(wire, 'kind')).sort().join('+') || '(missing)');
  bump(counts.interrogativePredicates, predicate);
  bump(counts.interrogativePortShapes, [subject.length, complement.length, modifiers.length].join('/'));
  if (!copularVerbs.has(predicate) || subject.length !== 1 || complement.length !== 1 || modifiers.length
    || ['negation', 'auxiliary', 'ellipsis'].some(slot => attrValues(clause, slot).length)) return;
  const matrix = demands.filter(wire => field(wire, 'scope') === 'matrix');
  if (matrix.length !== 1 || field(matrix[0], 'kind') !== 'value' || field(matrix[0], 'site') !== 'head') return;
  const ports = [...subject, ...complement];
  const owner = field(matrix[0], 'owner');
  if (!ports.includes(owner)) return;
  const topic = circuit.get(ports.find(id => id !== owner));
  if (topic?.type !== 'syntax.nominal' || circuit.get(owner)?.type !== 'syntax.nominal') return;
  const scope = new Set([clause.id, ...ports]);
  if (circuit.byType('syntax.relation').some(wire => scope.has(field(wire, 'from')) || scope.has(field(wire, 'to')))) return;
  bump(counts.cleanCopularValueTopics, [...attrValues(topic, 'dependent'), field(topic, 'head')].join(' ').toLowerCase());
}

function audit(a2, counts) {
  const baseline = projectNativeRecordEvidence(a2.circuit, { knowledgeStore, catalog: previousCatalog });
  const current = projectNativeRecordEvidence(a2.circuit, { knowledgeStore, catalog: directiveCatalog });
  const ids = new Set(baseline.circuit.wires.map(wire => wire.id));
  const directives = new Set(current.directives.map(wire => wire.id));
  const addedScopes = current.scopes.filter(wire => directives.has(field(wire, 'demand')));
  const scopeIds = new Set(addedScopes.map(wire => wire.id));
  const addedRequests = current.requests.filter(wire => scopeIds.has(field(wire, 'scope')));
  const requestIds = new Set(addedRequests.map(wire => wire.id));
  const addedProofs = current.evidence.filter(wire => requestIds.has(field(wire, 'request')));
  const baselineGoals = new Set(baseline.scopes.map(wire => field(wire, 'goal')));
  assert.equal(baseline.directives.length, 0);
  assert.equal(current.scopes.length, baseline.scopes.length + addedScopes.length);
  assert.equal(current.evidence.length, baseline.evidence.length + addedProofs.length);
  for (const wire of baseline.circuit.wires) assert.deepEqual(current.circuit.get(wire.id), wire);
  assert.ok(current.directives.every(wire => !ids.has(wire.id)));
  assert.ok(addedProofs.every(wire => field(wire, 'relevance') === 'unresolved'));
  counts.turns++;
  counts.goals += a2.roots.length;
  counts.priorScopes += baseline.scopes.length;
  counts.priorRecords += baseline.records.length;
  counts.priorProofs += baseline.evidence.length;
  for (const goal of a2.roots) {
    if (baselineGoals.has(goal.id)) continue;
    const clause = a2.circuit.get(field(goal, 'clause'));
    const form = field(clause, 'form');
    bump(counts.priorUnscoped, form ?? 'composite');
    if (form === 'interrogative') auditUnscopedInterrogative(a2.circuit, goal, clause, counts);
  }
  counts.directiveTurns += Number(addedScopes.length > 0);
  counts.directiveScopes += addedScopes.length;
  counts.directiveRequests += addedRequests.length;
  counts.directiveRecordTurns += Number(addedProofs.length > 0);
  counts.directiveProofs += addedProofs.length;
  for (const directive of current.directives) {
    bump(counts.directivePorts, field(current.circuit.get(field(directive, 'port')), 'port'));
  }
  for (const receipt of current.receipts) {
    if (requestIds.has(field(receipt, 'request'))) bump(counts.directiveStatuses, field(receipt, 'status'));
  }
}

function auditWholeTopics(a2, counts) {
  const baseline = projectNativeRecordEvidence(a2.circuit, { knowledgeStore, catalog: directiveCatalog });
  const current = projectNativeRecordEvidence(a2.circuit, { knowledgeStore, catalog: fullCatalog });
  const newScopes = current.scopes.filter(wire => !baseline.circuit.get(wire.id));
  const newRequests = current.requests.filter(wire => !baseline.circuit.get(wire.id));
  const newProofs = current.evidence.filter(wire => !baseline.circuit.get(wire.id));
  const newRequestIds = new Set(newRequests.map(wire => wire.id));
  for (const wire of baseline.circuit.wires) {
    const projected = current.circuit.get(wire.id);
    assert.ok(projected);
    assert.deepEqual(withoutWhole(projected), wire);
  }
  assert.ok(newProofs.every(wire => field(wire, 'relevance') === 'unresolved'));
  counts.turns++;
  counts.priorScopes += baseline.scopes.length;
  counts.priorProofs += baseline.evidence.length;
  counts.newScopeTurns += Number(newScopes.length > 0);
  counts.newScopes += newScopes.length;
  counts.newRequests += newRequests.length;
  counts.newProofTurns += Number(newProofs.length > 0);
  counts.newProofs += newProofs.length;
  for (const receipt of current.receipts) {
    const request = current.circuit.get(field(receipt, 'request'));
    if (!newRequestIds.has(request.id)) continue;
    const status = field(receipt, 'status');
    bump(counts.newRequestStatuses, status);
    const topic = counts.topics[field(request, 'label')] ??= {};
    bump(topic, status);
  }
}

const runAudit = wholeTopics ? auditWholeTopics : audit;
try {
  for (const { key, rows } of conversations) {
    const earlier = [];
    for (const [index, { parse }] of rows.entries()) {
      const syntax = parseSop(parse.sop ?? '');
      const position = index + 1;
      const speaker = 'user';
      const addresses = new Set(syntax.map(wire => wire.id));
      let id = 'record.current';
      while (addresses.has(id)) id += '.next';
      const current = { id, type: 'dialogue.current', attrs: { position: [String(position)], speaker: [speaker] } };
      const priorFrames = earlier.slice(Math.max(0, earlier.length - window));
      runAudit(interpretSemanticGoals([...syntax, current], { priorFrames }), cohorts.natural);
      earlier.push({ id: key + '/previous.' + position, position, speaker, syntax });
    }
  }
  for (const { item } of fixtures) runAudit(admittedA2(item).a2, cohorts.official);
} finally {
  knowledgeStore.close();
}
assert.equal(cohorts.natural.turns, 1358);
assert.equal(cohorts.official.turns, 480);
console.log(JSON.stringify({ source: { natural: provenance, official, contextFrames: window }, sqliteSha256: browserV1Digest, cohorts }, null, 2));
