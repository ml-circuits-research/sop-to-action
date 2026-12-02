import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseSop, readVal, writeVal, attrFirst, attrValues } from './sop.mjs';

// Each selector is one SOP node declaration without its id. Variables join
// decoded atom/string/ref values. The selector's id slot addresses the node id.
function selector(text, output = false) {
  const [wire, ...extra] = parseSop(`@selector ${text}`);
  if (extra.length) throw new Error(`Expected one graph selector: ${text}`);
  const fields = Object.entries(wire.attrs).flatMap(([key, rawValues]) => rawValues.map((raw) => {
    const mode = key.split('.')[0];
    const operator = ['matches', 'different'].includes(mode) && !output ? mode : 'equal';
    const slot = operator === 'equal' ? key : key.slice(mode.length + 1);
    const value = readVal(raw);
    if (operator === 'matches' && value.kind === 'var') throw new Error(`Regex is not constant: ${text}`);
    if (output && slot === 'as' && value.kind !== 'var') throw new Error(`Output id must be a variable: ${text}`);
    return { slot, operator, value, regex: operator === 'matches' ? new RegExp(value.v, 'iu') : null };
  }));
  return { type: wire.type, fields };
}

export function loadGraphRules(file) {
  return parseGraphRules(readFileSync(file, 'utf8'));
}

export function parseGraphRules(text) {
  const rules = [];
  for (const wire of parseSop(text)) {
    if (wire.type !== 'graph.rule') throw new Error(`Unexpected graph rule type: ${wire.type}`);
    const stage = Number(attrFirst(wire, 'stage', 0));
    const when = attrValues(wire, 'when').map((value) => selector(value));
    const unless = attrValues(wire, 'unless').map((value) => selector(value));
    const emit = attrValues(wire, 'emit').map((value) => selector(value, true));
    const consume = (wire.attrs.consume || []).map(readVal);
    const attrs = new Set(['stage', 'when', 'unless', 'emit', 'consume']);
    if (Object.keys(wire.attrs).some((key) => !attrs.has(key))
      || !Number.isSafeInteger(stage) || stage < 0 || !when.length || (!emit.length && !consume.length)
      || consume.some(({ kind }) => kind !== 'var')) {
      throw new Error(`Invalid graph rule: ${wire.id}`);
    }
    rules.push({ id: wire.id, stage, when, unless, emit, consume: consume.map(({ v }) => v) });
  }
  return rules.sort((a, b) => a.stage - b.stage);
}

function fieldValues(fact, key) {
  if (key === 'id') return [fact.id];
  for (const prefix of ['first.', 'last.', 'count.']) {
    if (!key.startsWith(prefix)) continue;
    const items = attrValues(fact, key.slice(prefix.length));
    if (prefix === 'count.') return [String(items.length)];
    return items.length ? [prefix === 'first.' ? items[0] : items.at(-1)] : [];
  }
  return attrValues(fact, key);
}

function equal(text, literal) {
  return String(text).toLowerCase() === String(literal).toLowerCase();
}

function* onFact(fact, fields, binding, index = 0) {
  const field = fields[index];
  if (!field) {
    yield binding;
    return;
  }
  const { slot, operator, value, regex } = field;
  const variable = value.kind === 'var';
  for (const actual of fieldValues(fact, slot)) {
    if (operator === 'matches') {
      if (regex.test(actual)) yield* onFact(fact, fields, binding, index + 1);
    } else if (operator === 'different') {
      if (variable ? binding.has(value.v) && binding.get(value.v) !== actual : !equal(actual, value.v)) {
        yield* onFact(fact, fields, binding, index + 1);
      }
    } else if (variable && !binding.has(value.v)) {
      yield* onFact(fact, fields, new Map(binding).set(value.v, actual), index + 1);
    } else if (variable ? binding.get(value.v) === actual : equal(actual, value.v)) {
      yield* onFact(fact, fields, binding, index + 1);
    }
  }
}

function* join(index, selectors, binding, position = 0, witnesses = []) {
  const condition = selectors[position];
  if (!condition) {
    yield { binding, witnesses };
    return;
  }
  for (const node of index.get(condition.type) || []) {
    for (const extended of onFact(node, condition.fields, binding)) {
      yield* join(index, selectors, extended, position + 1, [...witnesses, node.id]);
    }
  }
}

function bound(binding, value, rule) {
  if (value.kind !== 'var') return value.v;
  if (!binding.has(value.v)) throw new Error(`Unbound graph output ?${value.v} in ${rule}`);
  return binding.get(value.v);
}

function stableId(rule, key, position) {
  const hash = createHash('sha256').update(JSON.stringify([rule, key, position])).digest('hex');
  return `gr.${hash.slice(0, 24)}`;
}

function prepareOutputs(rule, binding, key) {
  const available = new Map(binding);
  const ids = rule.emit.map((output, position) => {
    const id = stableId(rule.id, key, position);
    const binder = output.fields.find((field) => field.slot === 'as');
    if (binder) {
      if (available.has(binder.value.v)) throw new Error(`Reused graph output id in ${rule.id}`);
      available.set(binder.value.v, id);
    }
    return id;
  });
  return rule.emit.map((output, position) => {
    const attrs = {};
    for (const { slot, value } of output.fields) {
      if (slot === 'as') continue;
      const ref = slot.startsWith('ref.');
      const field = ref ? slot.slice(4) : slot;
      (attrs[field] ??= []).push(writeVal(bound(available, value, rule.id),
        ref ? 'ref' : value.kind === 'var' ? null : value.kind));
    }
    return { id: ids[position], type: output.type, attrs };
  });
}

function factKey(wire) {
  return JSON.stringify([wire.type, Object.entries(wire.attrs).sort(([a], [b]) => a.localeCompare(b))]);
}

function typeIndex(active) {
  const index = new Map();
  for (const node of active.values()) {
    if (!index.has(node.type)) index.set(node.type, []);
    index.get(node.type).push(node);
  }
  return index;
}

function activate(rule, index, earlier, active, fired) {
  for (const { binding, witnesses } of join(index, rule.when, new Map())) {
    if (rule.unless.some((guard) => !join(earlier, [guard], binding).next().done)) continue;
    const key = JSON.stringify([...binding].sort(([a], [b]) => a.localeCompare(b)));
    if (fired.has(key)) continue;
    const consumed = [...new Set(rule.consume.map((key) => bound(binding, { kind: 'var', v: key }, rule.id)))];
    if (consumed.some((id) => !active.has(id) || !witnesses.includes(id))) {
      throw new Error(`Graph rule ${rule.id} can only consume matched facts`);
    }
    const produced = prepareOutputs(rule, binding, key);
    const known = new Set([...active.values()].filter((wire) => !consumed.includes(wire.id)).map(factKey));
    const fresh = [];
    // A named output owns an address and can be referenced from other emitted
    // nodes. Unnamed facts with equal content do not need a second identity.
    for (const [position, wire] of produced.entries()) {
      const key = factKey(wire);
      const named = rule.emit[position].fields.some((field) => field.slot === 'as');
      if (!named && known.has(key)) continue;
      known.add(key);
      fresh.push(wire);
    }
    fired.add(key);
    if (consumed.length || fresh.length) return { rule: rule.id, stage: rule.stage, witnesses, consumed, produced: fresh };
  }
  return null;
}

function applyFiring(active, firing) {
  for (const id of firing.witnesses) {
    if (!active.has(id)) throw new Error(`Unknown graph firing witness ${id}`);
  }
  for (const id of firing.consumed) {
    if (!active.delete(id)) throw new Error(`Unknown consumed graph node ${id}`);
  }
  for (const wire of firing.produced) {
    if (active.has(wire.id)) throw new Error(`Duplicate graph node id ${wire.id}`);
    active.set(wire.id, wire);
  }
}

function initialMap(input) {
  const active = new Map(input.map((wire) => [wire.id, wire]));
  if (active.size !== input.length) throw new Error('Duplicate graph input ids');
  return active;
}

export function runGraphProgram(input, rules, { maxFirings = 2000 } = {}) {
  const active = initialMap(input);
  const firings = [];
  const stages = [...new Set(rules.map((rule) => rule.stage))].sort((a, b) => a - b);
  for (const stage of stages) {
    const current = rules.filter((rule) => rule.stage === stage).map((rule) => ({ rule, fired: new Set() }));
    const earlier = typeIndex(active);
    let index = earlier;
    let changed;
    do {
      changed = false;
      // One firing per enabled rule per round. Earlier rules cannot exhaust
      // a chain before the others get a chance to run.
      for (const { rule, fired } of current) {
        const firing = activate(rule, index, earlier, active, fired);
        if (!firing) continue;
        if (firings.length >= maxFirings) throw new Error('Graph rule firing limit exceeded');
        applyFiring(active, firing);
        index = typeIndex(active);
        firings.push(firing);
        changed = true;
      }
    } while (changed);
  }
  return { wires: [...active.values()], firings };
}

export function replayGraphFirings(input, firings) {
  const active = initialMap(input);
  for (const firing of firings) applyFiring(active, firing);
  return [...active.values()];
}

// A scheduled matching wire can only read the facts listed in its inputs.
// Its rule firings are provenance for an atomic patch into the next wave.
export function graphRulePrimitive(rules, options) {
  return {
    reads: new Set(rules.flatMap((rule) => [...rule.when, ...rule.unless].map((selector) => selector.type))),
    execute(input) {
      const { wires, firings } = runGraphProgram(input, rules, options);
      const previous = new Set(input.map((wire) => wire.id));
      const current = new Set(wires.map((wire) => wire.id));
      return {
        add: wires.filter((wire) => !previous.has(wire.id)),
        retract: input.filter((wire) => !current.has(wire.id)).map((wire) => wire.id),
        evidence: firings,
      };
    },
  };
}
