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
const catalog = parseSop(readFileSync(knowledge('stages/native-realization/catalog'), 'utf8'));
const schema = new SchemaValidator([knowledge('schema/realization/native-observations')]);
const templateType = 'cnl.native_template';
const slotType = 'cnl.native_slot';
const labelType = 'cnl.native_label';
const templatePlanType = 'ground.native_cnl_plan';
const templates = catalog.filter(wire => wire.type === templateType);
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
check(defaultBudget <= maximumBudget && new Set(templates.map(wire => field(wire, 'rank'))).size === templates.length,
  'invalid template ranking or label budget policy');
for (const template of templates) {
  const used = new Set();
  interpolateCnl(template, key => { used.add(key); return ['']; });
  const declared = attrValues(template, 'field');
  check(declared.length === used.size && new Set(declared).size === used.size && declared.every(key => used.has(key)),
    'template does not declare its exact slots: ' + template.id);
}

function installTemplates(factory) {
  return templates.map(template => {
    const id = factory.get(template.id) ? factory.nextId('native.cnl.template.') : template.id;
    const declaration = id === template.id ? template : { ...template, id };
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
  const slots = attrValues(plan, 'slot').map(id => graph.get(id));
  const byName = new Map(slots.map(slot => [field(slot, 'name'), field(slot, 'value')]));
  check(slots.length === byName.size && byName.size === attrValues(template, 'field').length, 'ambiguous sentence slots');
  const text = interpolateCnl(template, name => byName.has(name) ? [byName.get(name)] : []);
  const wire = factory.makeWire(factory.nextId('native.cnl.sentence.'), 'cnl.native_sentence', {
    source: field(plan, 'source'),
    template: template.id,
    obligation: field(plan, 'obligation'),
    slot: slots.map(slot => slot.id),
    blocker: attrValues(plan, 'blocker'),
    label: attrValues(plan, 'label'),
    section: field(plan, 'section'),
    text,
  }, { source: 'ref', template: 'ref', obligation: 'ref', slot: 'ref', blocker: 'ref', label: 'ref', text: 'string' });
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

/** Realize one verified A6 circuit into grounded English CNL. */
export function realizeNativeObservations(source, options = {}) {
  const fields = Object.getOwnPropertyDescriptors(options);
  check(Reflect.ownKeys(fields).every(key => ['knowledgeStore', 'labelBudget'].includes(key)), 'unsupported option');
  const budget = (fields.labelBudget ? dataValue(fields.labelBudget) : undefined) ?? defaultBudget;
  check(Number.isSafeInteger(budget) && budget >= 0 && budget <= maximumBudget, 'invalid display-label budget');
  const store = fields.knowledgeStore ? dataValue(fields.knowledgeStore) : undefined;
  const input = admitNativeObservations(source);
  const original = input.circuit.wires;
  const factory = new Circuit(original);
  const installed = installTemplates(factory);
  const labels = captureLabels(factory, input.results, store, budget);
  const { wires } = runGraphProgram(factory.wires, rules, { addressScope: 'native_cnl' });
  const graph = new Circuit(wires);
  const plans = graph.byType(templatePlanType);
  const expected = new Set([...input.results, ...input.dispositions.filter(wire => field(wire, 'status') !== 'projected')]
    .map(wire => wire.id));
  if (!expected.size) expected.add(input.receipt.id);
  check(plans.length === expected.size && new Set(plans.map(wire => field(wire, 'source'))).size === expected.size
    && plans.every(wire => expected.has(field(wire, 'source'))), 'template coverage differs from admitted observations and dispositions');
  const usedSlots = new Set(plans.flatMap(plan => attrValues(plan, 'slot')));
  const slots = graph.byType(slotType).filter(wire => usedSlots.has(wire.id));
  const addresses = new Set(factory.wires.map(wire => wire.id));
  check(slots.every(wire => !addresses.has(wire.id)), 'generated slot address collision');
  for (const slot of slots) factory.addWire(slot);
  const sentences = plans.map(plan => makeSentence(factory, graph, plan)).sort(compareSentences);
  const text = sentences.map(wire => field(wire, 'text')).join('\n');
  const reply = factory.makeWire(factory.nextId('native.cnl.reply.'), 'cnl.native_reply', {
    execution: input.receipt.id, turn: field(input.receipt, 'turn'), status: input.status,
    sentence: sentences.map(wire => wire.id), text,
  }, { execution: 'ref', turn: 'ref', sentence: 'ref', text: 'string' });
  const usedTemplates = new Set(sentences.map(wire => field(wire, 'template')));
  const emitted = [...installed.filter(wire => usedTemplates.has(wire.id)), ...labels, ...slots, ...sentences, reply];
  validate(emitted, original);
  return { status: input.status, text, reply, sentences, slots, labels, circuit: new Circuit([...original, ...emitted]) };
}
