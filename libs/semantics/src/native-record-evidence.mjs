import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst as field, attrValues, parseSop, readVal } from '../../kernel/src/sop.mjs';
import { normalizeLabel } from '../../knowledge/src/label.mjs';
import { dataArray, dataValue } from './syntax-goals.mjs';

const world = name => new URL('../../../knowledge/' + name + '.sop', import.meta.url);
const read = name => parseSop(readFileSync(world(name), 'utf8'));
const rules = ['rules', 'resolve'].map(name => loadGraphRules(world('stages/native-record-evidence/' + name)));
const policyType = 'sem.native_record_policy';
const frameType = 'sem.native_record_frame';
const directiveType = 'sem.native_record_directive';
const scopeType = 'sem.native_record_scope';
const requestType = 'sem.native_record_request';
const receiptType = 'sem.native_record_receipt';
const evidenceType = 'sem.native_record_evidence';
const recordType = 'kb.record';
const budgetType = 'sem.native_record_budget';
const declarationTypes = new Set([frameType, policyType,
  'sem.native_record_directive_frame', 'sem.native_record_directive_policy', 'sem.native_record_topic_port',
]);
const demandOutputTypes = new Set([directiveType, scopeType, requestType]);
const installed = read('stages/native-record-evidence/catalog');
const [defaultBudget, ...additionalBudgets] = read('stages/native-record-evidence/budget');
const referencePolicy = read('stages/participant-options/catalog').filter(wire =>
  ['sem.participant_reference_form', 'sem.participant_excluded_heads'].includes(wire.type));
const schema = new SchemaValidator([
  new URL('../../../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url),
  ...['syntax-goals', 'command-roles', 'interpretation-outcome', 'information-demands', 'participant-options',
    'response-constraints', 'conversation-roles', 'goal-role-alternatives', 'native-relation-evidence',
    'relation-evidence', 'native-event-frames', 'native-event-role-preferences', 'native-record-evidence'].map(name => world('schema/semantic/' + name)),
  world('schema/data/edge'), world('schema/data/record'),
]);
const own = (record, key) => dataValue(record && Object.getOwnPropertyDescriptor(record, key));
const turnTypes = new Set(['turn.input', 'turn.syntax_input']);

function check(condition, message) {
  if (!condition) throw new TypeError('Invalid native record evidence: ' + message);
}

function validate(wires, referenceWires = []) {
  const checked = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  check(checked.ok, checked.violations[0]?.kind);
}

function validateBudget(budget) {
  check(budget?.type === budgetType, 'expected one record budget declaration');
  validate([budget]);
  const order = attrValues(budget, 'query_order');
  check(order.length === 2 && new Set(order).size === order.length, 'query order must cover each lookup slot exactly once');
}

check(additionalBudgets.length === 0, 'expected one installed record budget');
validateBudget(defaultBudget);
validate([...installed, ...referencePolicy]);

function snapshot(wire, admitsType) {
  check(wire && typeof wire === 'object' && !Array.isArray(wire), 'expected a typed wire');
  const descriptors = Object.getOwnPropertyDescriptors(wire);
  check(Reflect.ownKeys(descriptors).every(key => ['id', 'type', 'attrs'].includes(key)), 'unexpected wire field');
  const id = dataValue(descriptors.id);
  const type = dataValue(descriptors.type);
  check(typeof id === 'string' && id && typeof type === 'string' && admitsType(type), 'unsupported wire type or address');
  const raw = dataValue(descriptors.attrs);
  check(raw && typeof raw === 'object' && !Array.isArray(raw), 'expected typed wire attributes');
  const attrs = Object.getOwnPropertyDescriptors(raw);
  return { id, type, attrs: Object.fromEntries(Reflect.ownKeys(attrs).map(key => {
    check(typeof key === 'string' && schema.declaresSlot(type, key), 'unexpected attribute on ' + type);
    const tokens = dataArray(dataValue(attrs[key]));
    check(tokens.length && tokens.every(token => typeof token === 'string' && token), 'invalid wire values');
    return [key, tokens];
  })) };
}

function admittedInput(source) {
  const wires = dataArray(Array.isArray(source) ? source : own(source, 'wires')).map(wire => snapshot(wire, type =>
    schema.types.has(type) && !type.startsWith('sem.native_record_') && type !== recordType && !type.startsWith('ground.')));
  check(new Set(wires.map(wire => wire.id)).size === wires.length, 'duplicate current or retained address');
  validate(wires);
  const circuit = new Circuit(wires);
  const outcomes = circuit.byType('sem.interpretation_outcome');
  check(outcomes.length === 1, 'expected one current semantic outcome');
  const [outcome] = outcomes;
  const turn = field(outcome, 'turn');
  const turns = wires.filter(wire => turnTypes.has(wire.type));
  check(turns.length === 1 && turns[0].id === turn, 'expected the outcome’s own current turn');

  const owners = new Map();
  const assign = (ids, scope) => {
    for (const id of ids) {
      check(!owners.has(id), 'native address reused between current or retained frames');
      owners.set(id, scope);
    }
  };
  assign(attrValues(outcome, 'syntax'), outcome.id);
  for (const frame of circuit.byType('sem.participant_frame')) assign(attrValues(frame, 'syntax'), frame.id);
  const native = wires.filter(wire => wire.type.startsWith('syntax.'));
  check(native.length === owners.size && native.every(wire => owners.has(wire.id)), 'native evidence is outside the outcome and retained frames');
  for (const wire of native) {
    for (const token of Object.values(wire.attrs).flat()) {
      const { kind, v } = readVal(token);
      check(kind !== 'ref' || owners.get(v) === owners.get(wire.id), 'native reference crosses current or retained frame ownership');
    }
  }
  const current = native.filter(wire => owners.get(wire.id) === outcome.id);
  const clauses = current.filter(wire => wire.type === 'syntax.clause').map(wire => wire.id);
  const listedClauses = attrValues(outcome, 'clause');
  check(listedClauses.length === clauses.length && new Set(listedClauses).size === clauses.length
    && clauses.every(id => listedClauses.includes(id)), 'current clause inventory disagrees with outcome');
  const roots = circuit.byType('sem.request_goal');
  const listed = attrValues(outcome, 'goal');
  const status = field(outcome, 'status');
  check(listed.length === roots.length && new Set(listed).size === roots.length
    && (status === 'goal_hypotheses') === Boolean(roots.length)
    && (status === 'missing_syntax') === !current.length
    && roots.every(wire => listed.includes(wire.id) && field(wire, 'turn') === turn), 'current goal inventory disagrees with outcome');
  const anchors = new Set();
  for (const root of roots) {
    const candidate = circuit.get(field(root, 'candidate'));
    const composite = candidate.type === 'sem.coordinated_goal_candidate';
    const port = composite ? 'coordination' : 'clause';
    const anchor = field(root, port);
    check((composite || candidate.type === 'sem.syntax_goal_candidate') && field(candidate, 'turn') === turn
      && anchor && field(candidate, port) === anchor && owners.get(anchor) === outcome.id
      && !field(root, composite ? 'clause' : 'coordination') && !anchors.has(anchor),
    'goal candidate lacks its own current native anchor');
    anchors.add(anchor);
  }
  return wires;
}

function queryKey(request) {
  return JSON.stringify([normalizeLabel(field(request, 'label')), field(request, 'relation')]);
}

function inspectRows(rows, request, cap, occupied, budget) {
  if (!Array.isArray(rows) || rows.length > cap + 1) return { status: 'invalid_evidence', records: [] };
  if (rows.length > cap) return { status: 'record_budget_exceeded', records: [] };
  try {
    const records = new Map();
    for (const raw of dataArray(rows)) {
      const record = snapshot(raw, type => type === recordType);
      validate([record]);
      check(normalizeLabel(field(record, 'label')) === normalizeLabel(field(request, 'label'))
        && field(record, 'relation') === field(request, 'relation') && field(record, 'source_id').trim()
        && field(record, 'value').trim() && !occupied.has(record.id), 'record disagrees with its lookup');
      if (field(record, 'value').length > Number(field(budget, 'record_chars'))) {
        return { status: 'record_budget_exceeded', records: [] };
      }
      check(!records.has(record.id) || isDeepStrictEqual(records.get(record.id), record), 'conflicting record provenance');
      records.set(record.id, record);
    }
    return { status: records.size ? 'matches' : 'no_match', records: [...records.values()] };
  } catch (error) {
    if (!(error instanceof TypeError || error instanceof SyntaxError)) throw error;
    return { status: 'invalid_evidence', records: [] };
  }
}

function orderedGroups(groups, budget) {
  const order = attrValues(budget, 'query_order');
  const normalized = field(budget, 'normalize');
  const key = request => JSON.stringify(order.map(slot => {
    const value = field(request, slot);
    return slot === normalized ? normalizeLabel(value) : value;
  }));
  return [...groups.values()].map(group => ({ group, sortKey: key(group[0]) }))
    .sort((left, right) => left.sortKey < right.sortKey ? -1 : left.sortKey > right.sortKey ? 1 : 0)
    .map(({ group }) => group);
}

function observe(requests, store, factory, budget) {
  const groups = Map.groupBy(requests, queryKey);
  const cap = Number(field(budget, 'records'));
  const max = Number(field(budget, 'queries'));
  const occupied = new Set(factory.wires.map(wire => wire.id));
  const receipts = [];
  const records = new Map();
  for (const [index, group] of orderedGroups(groups, budget).entries()) {
    const first = group[0];
    let result = { status: 'unavailable', records: [] };
    if (typeof store?.lookup === 'function') {
      if (index >= max) result.status = 'query_budget_exceeded';
      else {
        const label = group.map(wire => field(wire, 'label')).sort()[0];
        let rows;
        let available = true;
        try {
          rows = store.lookup(label, { relation: field(first, 'relation'), limit: cap + 1 });
        } catch {
          available = false;
        }
        if (available) result = inspectRows(rows, first, cap, occupied, budget);
      }
    }
    if (result.records.some(wire => records.has(wire.id) && !isDeepStrictEqual(wire, records.get(wire.id)))) {
      result = { status: 'invalid_evidence', records: [] };
    }
    for (const wire of result.records) {
      records.set(wire.id, wire);
      if (!factory.get(wire.id)) factory.addWire(wire);
    }
    for (const request of group) {
      const receipt = makeReceipt(factory, request, result);
      occupied.add(receipt.id);
      receipts.push(receipt);
    }
  }
  return [...records.values(), ...receipts];
}

function makeReceipt(factory, request, { status, records }) {
  const receipt = factory.makeWire(factory.nextId('native.record.receipt.'), receiptType, {
    request: request.id, status, record: records.map(wire => wire.id),
  }, { request: 'ref', record: 'ref' });
  factory.addWire(receipt);
  return receipt;
}

/** Attach bounded, unresolved record observations to one typed A2 circuit. */
export function projectNativeRecordEvidence(source, options = {}) {
  const fields = Object.getOwnPropertyDescriptors(options);
  check(Reflect.ownKeys(fields).every(key => ['knowledgeStore', 'catalog', 'budget'].includes(key)), 'unsupported option');
  const store = fields.knowledgeStore ? dataValue(fields.knowledgeStore) : undefined;
  const override = fields.catalog ? dataValue(fields.catalog) : undefined;
  const budget = fields.budget ? snapshot(dataValue(fields.budget), type => type === budgetType) : defaultBudget;
  validateBudget(budget);
  const original = admittedInput(source);
  const declarations = override === undefined ? installed : [
    ...installed.filter(wire => !declarationTypes.has(wire.type)),
    ...dataArray(override).map(wire => snapshot(wire, type => declarationTypes.has(type))),
  ];
  validate(declarations);
  const seed = [...original, ...declarations, budget];
  check(new Set(seed.map(wire => wire.id)).size === seed.length, 'duplicate evidence or policy address');
  const ids = new Set(seed.map(wire => wire.id));
  for (const wire of referencePolicy) {
    let id = wire.id;
    while (ids.has(id)) id += '.record_policy';
    ids.add(id);
    seed.push(id === wire.id ? wire : { ...wire, id });
  }
  const prepared = runGraphProgram(seed, rules[0], { addressScope: 'native_record_demand' }).wires
    .filter(wire => demandOutputTypes.has(wire.type));
  const scoped = new Set(prepared.flatMap(wire => ['frame', 'port_pair', 'policy', 'budget', 'port'].flatMap(slot => attrValues(wire, slot))));
  const active = [...declarations, budget].filter(wire => scoped.has(wire.id));
  validate([...active, ...prepared], original);
  const factory = new Circuit([...original, ...active, ...prepared]);
  check(factory.wires.length === original.length + active.length + prepared.length, 'generated address conflicts with evidence');
  const requests = factory.byType(requestType);
  const observations = observe(requests, store, factory, budget);
  validate(observations, [...original, ...prepared]);
  const evidence = runGraphProgram([...requests, ...observations], rules[1], { addressScope: 'native_record_evidence' }).wires
    .filter(wire => wire.type === evidenceType);
  validate(evidence, factory.wires);
  const circuit = new Circuit([...factory.wires, ...evidence]);
  check(circuit.wires.length === factory.wires.length + evidence.length, 'generated observation address collision');
  return { circuit, directives: circuit.byType(directiveType), scopes: circuit.byType(scopeType), requests, receipts: circuit.byType(receiptType),
    records: circuit.byType(recordType), evidence: circuit.byType(evidenceType) };
}
