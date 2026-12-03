import { readFileSync } from 'node:fs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { attrFirst as field, attrValues, parseSop, readVal, writeVal } from '../../kernel/src/sop.mjs';
import { normalizeLabel } from '../../knowledge/src/label.mjs';

const knowledge = name => new URL('../../../knowledge/' + name + '.sop', import.meta.url);
const read = name => parseSop(readFileSync(knowledge(name), 'utf8'));
const recordStage = 'stages/native-record-evidence/';
const demandRules = loadGraphRules(knowledge(recordStage + 'rules'));
const receiptRules = [loadGraphRules(knowledge(recordStage + 'resolve')),
  loadGraphRules(knowledge('stages/goal-preservation/record-integrity'))].flat();
const [installedBudget] = read(recordStage + 'budget');
const visibility = [
  ...read(recordStage + 'catalog').filter(wire => [
    'sem.native_record_determiner', 'sem.native_record_discourse_exclusion',
  ].includes(wire.type)),
  ...read('stages/participant-options/catalog').filter(wire => [
    'sem.participant_reference_form', 'sem.participant_excluded_heads',
  ].includes(wire.type)),
];

export const recordAttachments = [
  ['record_scope', 'sem.native_record_scope'],
  ['record_request', 'sem.native_record_request'],
  ['record_receipt', 'sem.native_record_receipt'],
  ['record_evidence', 'sem.native_record_evidence'],
  ['record_directive', 'sem.native_record_directive'],
];
const [scopeType, requestType, receiptType, evidenceType, directiveType] = recordAttachments.map(([, type]) => type);
const observationTypes = new Set(recordAttachments.map(([, type]) => type));
const declarationTypes = new Set([
  'sem.native_record_frame', 'sem.native_record_policy', 'sem.native_record_port_pair', 'sem.native_record_budget',
  'sem.native_record_directive_frame', 'sem.native_record_directive_policy', 'sem.native_record_topic_port',
]);
const recordType = 'kb.record';
const normalize = (wire, fields = {}) => JSON.stringify([wire.type, Object.entries({ ...wire.attrs, ...fields })
  .sort(([key], [other]) => key.localeCompare(other))
  .map(([key, tokens]) => [key, tokens.map(token => {
    const { kind, v } = readVal(token);
    return [kind, v];
  })])]);
const values = (wires, value) => new Set(wires.map(wire => field(wire, value)));
const matching = (entries, expected) => entries.length === expected.size && new Set(entries).size === expected.size
  && entries.every(entry => expected.has(entry));

function withVisibility(wires) {
  const addresses = new Set(wires.map(wire => wire.id));
  return [...wires, ...visibility.map(wire => {
    let id = wire.id;
    while (addresses.has(id)) id += '.record_policy';
    addresses.add(id);
    return { ...wire, id };
  })];
}

/** Check the captured lookup and all goal-local witnesses without re-querying a store. */
export function validateRecordEvidence(circuit, check) {
  const declarations = circuit.wires.filter(wire => declarationTypes.has(wire.type));
  const scopes = circuit.byType(scopeType);
  const requests = circuit.byType(requestType);
  const receipts = circuit.byType(receiptType);
  const evidence = circuit.byType(evidenceType);
  const directives = circuit.byType(directiveType);
  const records = circuit.byType(recordType);
  if (![declarations, scopes, requests, receipts, evidence, directives, records].some(wires => wires.length)) return;

  const [outcome] = circuit.byType('sem.interpretation_outcome');
  const current = new Set(attrValues(outcome, 'syntax'));
  check(directives.every(wire => ['clause', 'owner', 'relation'].flatMap(slot => attrValues(wire, slot))
    .every(id => current.has(id))), 'record directive does not own current native syntax');
  check(scopes.every(scope => [field(scope, 'clause'), field(scope, 'topic'),
    field(circuit.get(field(scope, 'demand')), 'owner')].every(id => current.has(id))),
  'record scope does not own current native syntax');

  const original = circuit.wires.filter(wire => !observationTypes.has(wire.type) && wire.type !== recordType);
  const projected = runGraphProgram(withVisibility(original), demandRules, { addressScope: 'preserved_record_demand' }).wires;
  const expectedDirectives = new Map(projected.filter(wire => wire.type === directiveType).map(wire => [normalize(wire), wire.id]));
  const matchedDirectives = new Map(directives.map(wire => [wire.id, expectedDirectives.get(normalize(wire))]));
  check([...matchedDirectives.values()].every(Boolean) && new Set(matchedDirectives.values()).size === directives.length,
    'record directive lacks its own native directive and topic evidence');
  const matchDemand = scope => {
    const demand = field(scope, 'demand');
    return matchedDirectives.has(demand) ? { demand: [writeVal(matchedDirectives.get(demand), 'ref')] } : {};
  };
  const expectedScopes = new Map(projected.filter(wire => wire.type === scopeType).map(wire => [normalize(wire), wire.id]));
  const matchedScopes = new Map(scopes.map(wire => [wire.id, expectedScopes.get(normalize(wire, matchDemand(wire)))]));
  check([...matchedScopes.values()].every(Boolean) && new Set(matchedScopes.values()).size === scopes.length,
    'record scope lacks its own native request and topic evidence');

  const expectedRequests = new Set(projected.filter(wire => wire.type === requestType).map(wire => normalize(wire)));
  const requestsByShape = requests.map(wire => normalize(wire, { scope: [writeVal(matchedScopes.get(field(wire, 'scope')), 'ref')] }));
  check(new Set(requestsByShape).size === requests.length && requestsByShape.every(shape => expectedRequests.has(shape)),
    'record request lacks its own typed topic, policy or earlier option');
  const byArchivedWire = new Map();
  for (const frame of circuit.byType('sem.participant_frame')) {
    for (const id of attrValues(frame, 'syntax')) {
      if (!byArchivedWire.has(id)) byArchivedWire.set(id, []);
      byArchivedWire.get(id).push(frame.id);
    }
  }
  for (const request of requests) {
    const option = circuit.get(field(request, 'option'));
    if (!option) continue;
    const frame = field(option, 'frame');
    const mentions = [field(option, 'clause'), field(option, 'nominal')];
    check(mentions.every(id => byArchivedWire.get(id)?.length === 1 && byArchivedWire.get(id)[0] === frame),
      'record request lacks uniquely owned earlier option evidence');
  }
  check(matching([...values(requests, 'scope')], new Set(scopes.map(wire => wire.id))), 'record scope has no request');
  check(matching([...values(scopes, 'demand')].filter(id => matchedDirectives.has(id)),
    new Set(directives.map(wire => wire.id))), 'record directive has no scope');
  const citedDeclarations = new Set([...scopes, ...requests, ...directives].flatMap(wire => ['frame', 'port', 'port_pair', 'policy', 'budget']
    .flatMap(slot => attrValues(wire, slot))));
  check(matching(declarations.map(wire => wire.id), citedDeclarations), 'uncited record declaration');
  const budgets = new Set(requests.map(wire => field(wire, 'budget')));
  check(budgets.size === 1 && normalize(circuit.get([...budgets][0])) === normalize(installedBudget),
    'record requests lack the installed lookup budget');

  check(matching(receipts.map(wire => field(wire, 'request')), new Set(requests.map(wire => wire.id))),
    'each record request needs one scoped lookup receipt');
  const confirmed = runGraphProgram([...requests, ...receipts, ...records], receiptRules, { addressScope: 'preserved_record_receipts' }).wires;
  check(matching(confirmed.filter(wire => wire.type === 'ground.preserved_record_receipt').map(wire => field(wire, 'receipt')),
    new Set(receipts.map(wire => wire.id))), 'record receipt status disagrees with its records');
  check(matching(evidence.map(wire => normalize(wire)), new Set(confirmed
    .filter(wire => wire.type === evidenceType).map(wire => normalize(wire)))), 'record evidence disagrees with its lookup receipt');
  const attachedRecords = new Set(receipts.flatMap(wire => attrValues(wire, 'record')));
  check(matching(records.map(wire => wire.id), attachedRecords), 'record has no scoped receipt');

  const queryResults = new Map();
  const queryOf = new Map();
  for (const receipt of receipts) {
    const request = circuit.get(field(receipt, 'request'));
    const label = normalizeLabel(field(request, 'label'));
    const relation = field(request, 'relation');
    const budget = circuit.get(field(request, 'budget'));
    const ids = attrValues(receipt, 'record');
    check(new Set(ids).size === ids.length && ids.length <= Number(field(budget, 'records')), 'record receipt exceeds its record budget');
    for (const id of ids) {
      const record = circuit.get(id);
      check(normalizeLabel(field(record, 'label')) === label && field(record, 'relation') === relation
        && field(record, 'source_id').trim().length > 0 && field(record, 'value').trim().length > 0
        && field(record, 'value').length <= Number(field(budget, 'record_chars')), 'record disagrees with captured lookup provenance');
    }
    const query = JSON.stringify([label, relation]);
    const result = normalize(receipt, { request: [], record: [...(receipt.attrs.record ?? [])].sort() });
    check(!queryResults.has(query) || queryResults.get(query) === result, 'duplicate lookup receipts disagree');
    queryResults.set(query, result);
    queryOf.set(receipt.id, query);
  }
  const executed = new Set(confirmed.filter(wire => wire.type === 'ground.preserved_record_lookup')
    .map(wire => queryOf.get(field(wire, 'receipt'))));
  check(executed.size <= Number(field(installedBudget, 'queries')), 'record receipts exceed the lookup query budget');
}
