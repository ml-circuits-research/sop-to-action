import { readFileSync } from 'node:fs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { admitNativeObservations } from '../../execution/src/native-observations-contract.mjs';
import { dataValue } from '../../semantics/src/syntax-goals.mjs';
import { interpolateCnl } from './composition.mjs';

const knowledge = path => new URL('../../../knowledge/' + path + '.sop', import.meta.url);
const rules = loadGraphRules(knowledge('stages/native-realization/rules'));
const groupRules = loadGraphRules(knowledge('stages/native-realization/repetition'));
const catalog = parseSop(readFileSync(knowledge('stages/native-realization/catalog'), 'utf8'));
const schema = new SchemaValidator([knowledge('schema/realization/native-observations')]);
const templateType = 'cnl.native_template';
const slotType = 'cnl.native_slot';
const labelType = 'cnl.native_label';
const demandLabelType = 'cnl.native_demand_label';
const roleConnectorType = 'cnl.native_action_role_connector';
const templatePlanType = 'ground.native_cnl_plan';
const templates = catalog.filter(wire => wire.type === templateType);
const releases = catalog.filter(wire => wire.type === 'cnl.native_record_release');
const demandLabels = catalog.filter(wire => wire.type === demandLabelType);
const actionRoleConnectors = catalog.filter(wire => wire.type === roleConnectorType);
const participantForms = parseSop(readFileSync(knowledge('stages/participant-options/catalog'), 'utf8'))
  .filter(wire => ['sem.participant_reference_form', 'sem.participant_excluded_heads'].includes(wire.type));
const groupPolicies = catalog.filter(wire => wire.type === 'cnl.native_group_policy');
const [labelPolicy] = catalog.filter(wire => wire.type === 'cnl.native_label_policy');
const defaultBudget = Number(field(labelPolicy, 'budget'));
const maximumBudget = Number(field(labelPolicy, 'maximum'));

function check(condition, message) {
  if (!condition) throw new TypeError('Invalid native realization: ' + message);
}

function validate(wires, referenceWires = []) {
  const result = schema.validate(wires, { strictUnknownTypes: true, referenceWires });
  check(result.ok, result.violations[0]?.kind);
}

validate(catalog);
check(new Set(releases.map(wire => field(wire, 'source'))).size === releases.length, 'duplicate record release');
function textDeclarations(declarations, type, key, textField) {
  check(declarations.every(wire => wire.type === type && field(wire, textField)?.trim())
    && new Set(declarations.map(wire => field(wire, key))).size === declarations.length, 'invalid or ambiguous text declaration');
  validate(declarations);
  return declarations;
}
textDeclarations(demandLabels, demandLabelType, 'kind', 'label');
textDeclarations(actionRoleConnectors, roleConnectorType, 'role', 'connector');

function authoredText(descriptor, defaults, type, key, textField) {
  if (!descriptor) return defaults;
  const source = dataValue(descriptor);
  check(typeof source === 'string', 'invalid text catalog');
  return textDeclarations(parseSop(source), type, key, textField);
}
check(defaultBudget <= maximumBudget && new Set(templates.map(wire => field(wire, 'rank'))).size === templates.length,
  'invalid template ranking or label budget policy');
for (const template of templates) {
  const used = new Set();
  interpolateCnl(template, key => { used.add(key); return ['']; });
  const declared = attrValues(template, 'field');
  check(declared.length === used.size && new Set(declared).size === used.size && declared.every(key => used.has(key)),
    'template does not declare its exact slots: ' + template.id);
}

check(new Set(groupPolicies.map(wire => field(wire, 'template'))).size === groupPolicies.length, 'duplicate group policy');
for (const policy of groupPolicies) {
  const base = templates.find(template => template.id === field(policy, 'template'));
  const fields = new Set(attrValues(base, 'field'));
  let counted = false;
  interpolateCnl(policy, key => {
    counted ||= key === 'count';
    check(key === 'count' || fields.has(key), 'invalid group slot: ' + key);
    return [''];
  });
  check(counted, 'group policy must render a member count');
}

function installDeclarations(factory, rows, prefix) {
  return rows.map(wire => {
    const id = factory.get(wire.id) ? factory.nextId(prefix) : wire.id;
    const declaration = id === wire.id ? wire : { ...wire, id };
    factory.addWire(declaration);
    return declaration;
  });
}

function captureLabels(factory, observations, store, budget) {
  const iris = [...new Set(observations.flatMap(wire => ['subject', 'object'].map(slot => field(wire, slot))))].sort();
  let calls = 0;
  return iris.map(iri => {
    let status = 'unavailable';
    let label;
    if (typeof store?.displayLabel === 'function') {
      if (calls >= budget) status = 'budget_exceeded';
      else {
        calls++;
        try {
          const observed = store.displayLabel(iri);
          if (typeof observed === 'string' && observed.trim()) {
            status = 'found';
            label = observed;
          } else if (observed == null || typeof observed === 'string') status = 'missing';
        } catch {
          status = 'unavailable';
        }
      }
    }
    const wire = factory.makeWire(factory.nextId('native.cnl.label.'), labelType, {
      iri, status, label, provider: 'knowledge_store_display_label',
    }, { iri: 'string', label: 'string' });
    factory.addWire(wire);
    return wire;
  });
}

function makeSentence(factory, graph, plan) {
  const template = graph.get(field(plan, 'template'));
  const slotIds = attrValues(plan, 'slot');
  const slots = slotIds.map(id => graph.get(id));
  const contextual = attrValues(plan, 'context_slot').filter(id => !slotIds.includes(id));
  const byName = new Map(slots.map(slot => [field(slot, 'name'), field(slot, 'value')]));
  check(slots.length === byName.size && byName.size === attrValues(template, 'field').length, 'ambiguous sentence slots');
  const text = interpolateCnl(template, name => byName.has(name) ? [byName.get(name)] : []);
  const wire = factory.makeWire(factory.nextId('native.cnl.sentence.'), 'cnl.native_sentence', {
    source: field(plan, 'source'),
    template: template.id,
    obligation: field(plan, 'obligation'),
    slot: slots.map(slot => slot.id),
    context_slot: contextual,
    blocker: attrValues(plan, 'blocker'),
    label: attrValues(plan, 'label'),
    section: field(plan, 'section'),
    text,
  }, { source: 'ref', template: 'ref', obligation: 'ref', slot: 'ref', context_slot: 'ref', blocker: 'ref', label: 'ref', text: 'string' });
  factory.addWire(wire);
  return wire;
}

function compareSentences(left, right) {
  const section = Number(field(left, 'section')) - Number(field(right, 'section'));
  if (section) return section;
  const a = field(left, 'text');
  const b = field(right, 'text');
  return a < b ? -1 : a > b ? 1 : 0;
}

function composeRepeatedSentences(factory, sentences, installed) {
  const activeTemplates = new Set(sentences.map(sentence => field(sentence, 'template')));
  const policies = groupPolicies.flatMap(policy => {
    const template = installed[templates.findIndex(row => row.id === field(policy, 'template'))].id;
    if (!activeTemplates.has(template)) return [];
    return [factory.makeWire(factory.nextId('native.cnl.group_policy.'), policy.type,
      { template, scope: field(policy, 'scope'), pattern: field(policy, 'pattern') },
      { template: 'ref', pattern: 'string' })];
  });
  const { wires } = runGraphProgram([...factory.wires, ...policies], groupRules, { addressScope: 'native_cnl_group' });
  const plans = wires.filter(wire => wire.type === 'ground.native_cnl_group_plan');
  const groupBySentence = new Map();
  for (const plan of plans) {
    const members = attrValues(plan, 'member');
    check(new Set(members).size === members.length && members.length > 1, 'invalid group membership');
    for (const id of members) {
      check(!groupBySentence.has(id), 'ambiguous group membership');
      groupBySentence.set(id, plan);
    }
  }
  const policyById = new Map(policies.map(wire => [wire.id, wire]));
  const buckets = Map.groupBy(sentences, sentence => groupBySentence.get(sentence.id) ?? sentence);
  const groups = [];
  const usedPolicies = new Map();
  const text = [...buckets.values()].map(members => {
    const [first] = members;
    if (members.length === 1) return field(first, 'text');
    const policy = policyById.get(field(groupBySentence.get(first.id), 'policy'));
    if (!usedPolicies.has(policy.id)) {
      factory.addWire(policy);
      usedPolicies.set(policy.id, policy);
    }
    const slots = new Map(attrValues(first, 'slot').map(id => {
      const slot = factory.get(id);
      return [field(slot, 'name'), field(slot, 'value')];
    }));
    const summary = interpolateCnl(policy, name => name === 'count' ? [String(members.length)] : [slots.get(name)]);
    const group = factory.makeWire(factory.nextId('native.cnl.group.'), 'cnl.native_group', {
      policy: policy.id, member: members.map(wire => wire.id), text: summary,
    }, { policy: 'ref', member: 'ref', text: 'string' });
    groups.push(group);
    factory.addWire(group);
    return summary;
  }).join('\n');
  return { groups, groupDeclarations: [...usedPolicies.values()], text };
}

/** Realize one verified A6 circuit into grounded English CNL. */
export function realizeNativeObservations(source, options = {}) {
  const fields = Object.getOwnPropertyDescriptors(options);
  check(Reflect.ownKeys(fields).every(key => ['knowledgeStore', 'labelBudget', 'composeRepeated', 'demandCatalog', 'actionRoleCatalog'].includes(key)), 'unsupported option');
  const budget = (fields.labelBudget ? dataValue(fields.labelBudget) : undefined) ?? defaultBudget;
  check(Number.isSafeInteger(budget) && budget >= 0 && budget <= maximumBudget, 'invalid display-label budget');
  const composeRepeated = fields.composeRepeated ? dataValue(fields.composeRepeated) : false;
  check(typeof composeRepeated === 'boolean', 'invalid repeated composition option');
  const store = fields.knowledgeStore ? dataValue(fields.knowledgeStore) : undefined;
  const selectedDemands = authoredText(fields.demandCatalog, demandLabels, demandLabelType, 'kind', 'label');
  const selectedRoles = authoredText(fields.actionRoleCatalog, actionRoleConnectors, roleConnectorType, 'role', 'connector');
  const input = admitNativeObservations(source);
  const original = input.circuit.wires;
  const factory = new Circuit(original);
  const installed = installDeclarations(factory, templates, 'native.cnl.template.');
  const installedWitnesses = [
    ...installDeclarations(factory, releases, 'native.cnl.release.'),
    ...installDeclarations(factory, selectedDemands, 'native.cnl.demand.'),
    ...installDeclarations(factory, selectedRoles, 'native.cnl.action_role.'),
  ];
  installDeclarations(factory, participantForms, 'native.cnl.participant_form.');
  const labels = captureLabels(factory, input.circuit.byType('exec.observed_relation_value'), store, budget);
  const { wires } = runGraphProgram(factory.wires, rules, { addressScope: 'native_cnl' });
  const graph = new Circuit(wires);
  const plans = graph.byType(templatePlanType);
  const expected = new Set([...input.results, ...input.dispositions.filter(wire => field(wire, 'status') !== 'projected')]
    .map(wire => wire.id));
  if (!expected.size) expected.add(input.receipt.id);
  check(plans.length === expected.size && new Set(plans.map(wire => field(wire, 'source'))).size === expected.size
    && plans.every(wire => expected.has(field(wire, 'source'))), 'template coverage differs from admitted observations and dispositions');
  const usedSlots = new Set(plans.flatMap(plan => [...attrValues(plan, 'slot'), ...attrValues(plan, 'context_slot')]));
  const slots = graph.byType(slotType).filter(wire => usedSlots.has(wire.id));
  const addresses = new Set(factory.wires.map(wire => wire.id));
  check(slots.every(wire => !addresses.has(wire.id)), 'generated slot address collision');
  for (const slot of slots) factory.addWire(slot);
  const sentences = plans.map(plan => makeSentence(factory, graph, plan)).sort(compareSentences);
  const { groups, groupDeclarations, text } = composeRepeated
    ? composeRepeatedSentences(factory, sentences, installed)
    : { groups: [], groupDeclarations: [], text: sentences.map(wire => field(wire, 'text')).join('\n') };
  const reply = factory.makeWire(factory.nextId('native.cnl.reply.'), 'cnl.native_reply', {
    execution: input.receipt.id, turn: field(input.receipt, 'turn'), status: input.status,
    sentence: sentences.map(wire => wire.id), group: groups.map(wire => wire.id), text,
  }, { execution: 'ref', turn: 'ref', sentence: 'ref', group: 'ref', text: 'string' });
  const usedTemplates = new Set(sentences.map(wire => field(wire, 'template')));
  const usedWitnesses = new Set(slots.flatMap(wire => attrValues(wire, 'witness')));
  const usedDeclarations = [...installed.filter(wire => usedTemplates.has(wire.id)),
    ...installedWitnesses.filter(wire => usedWitnesses.has(wire.id))];
  const emitted = [...usedDeclarations, ...labels, ...slots, ...sentences, ...groupDeclarations, ...groups, reply];
  validate(emitted, original);
  return { status: input.status, text, reply, sentences, slots, labels, ...(composeRepeated ? { groups } : {}), circuit: new Circuit([...original, ...emitted]) };
}
