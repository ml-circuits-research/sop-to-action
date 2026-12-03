import { graphRuleSnapshot } from './graph-rules.mjs';
import { readVal } from './sop.mjs';

const variableToken = readVal('?variable').kind;
const budgetReached = Symbol('graph rule diagnostic inspection budget');

const fieldVariables = field => {
  const variables = (field.pair ?? field.slice ?? [field.value])
    .filter(value => value.kind === variableToken).map(value => value.v);
  const dynamic = /^(?:count\.|all\.)?field\.var\.(.+)$/u.exec(field.slot);
  return dynamic ? [...variables, dynamic[1]] : variables;
};

const patternVariables = pattern => new Set(pattern.fields.flatMap(fieldVariables));
const unbound = (pattern, binding) => [...patternVariables(pattern)].filter(name => !binding.has(name)).sort();

const requiredOperators = new Set(['different', 'inside', 'outside', 'less', 'before', 'starts_with',
  'matches_slice', 'matches_slice_regex']);

function awaitsBinding(pattern, binding) {
  return pattern.fields.some(field => {
    const dynamic = /^(?:count\.|all\.)?field\.var\.(.+)$/u.exec(field.slot);
    return (dynamic && !binding.has(dynamic[1])) || (requiredOperators.has(field.operator)
      && fieldVariables(field).some(name => !binding.has(name)));
  });
}

function describe(pattern, position, binding) {
  const bound = [...patternVariables(pattern)].filter(name => binding.has(name)).sort();
  return {
    position,
    type: pattern.type,
    pattern: pattern.source,
    bindings: Object.fromEntries(bound.map(name => [name, binding.get(name)])),
    unbound: unbound(pattern, binding),
  };
}

function anchoredId(pattern, binding) {
  const address = pattern.fields.find(field => field.slot === 'id' && field.operator === 'equal');
  if (!address) return undefined;
  return address.value.kind === variableToken ? binding.get(address.value.v) : address.value.v;
}

function assess(rule, output, snapshot, selection, count) {
  const binding = snapshot.fork(selection.binding);
  const matched = selection.matched;
  const collections = [];
  for (const [position, pattern] of rule.collect.entries()) {
    count();
    const condition = describe(pattern, position, binding);
    if (binding.has(pattern.target)) {
      collections.push({ ...condition, status: 'binding_conflict', minimum: pattern.minimum, maximum: pattern.maximum });
      continue;
    }
    if (condition.unbound.length) {
      collections.push({ ...condition, status: 'deferred', minimum: pattern.minimum, maximum: pattern.maximum });
      continue;
    }
    const inventory = snapshot.collect(pattern, binding, count);
    if (!inventory) {
      collections.push({ ...condition, status: 'stale', minimum: pattern.minimum, maximum: pattern.maximum });
      continue;
    }
    const size = inventory.values.length;
    const status = size < pattern.minimum ? 'short' : size > pattern.maximum ? 'over' : 'matched';
    collections.push({
      ...condition, status, minimum: pattern.minimum, maximum: pattern.maximum,
      witnesses: inventory.ids, projected: inventory.values, deficit: Math.max(0, pattern.minimum - size),
    });
    if (status === 'matched') binding.set(pattern.target, inventory.values);
  }

  // A skipped selector that can be witnessed under the resulting bindings
  // is no counterfactual. Its fully supported path is explored separately.
  if (selection.skipped.some(position => !snapshot.match(rule.when[position], binding, count).next().done)) return null;
  const missing = selection.skipped.map(position => {
    count();
    const pattern = rule.when[position];
    const condition = describe(pattern, position, binding);
    // If the requested address already exists, adding another fact would not
    // fix its incompatible shape. Keep the actual address as a conflict.
    const id = anchoredId(pattern, binding);
    if (awaitsBinding(pattern, binding)) return { ...condition, status: 'deferred' };
    if (snapshot.get(id)) return { ...condition, status: 'conflicting_address', witness: id };
    return { ...condition, status: pattern.type === output.type ? 'potentially_circular' : 'missing' };
  });
  const incomplete = missing.length > 0 || collections.some(item => item.status !== 'matched');
  const guards = rule.unless.map((pattern, position) => {
    count();
    const condition = describe(pattern, position, binding);
    if (incomplete && condition.unbound.length) return { ...condition, status: 'deferred' };
    const hit = snapshot.guard(pattern, binding, count).next();
    return hit.done ? { ...condition, status: 'clear' } : { ...condition, status: 'blocking', witness: hit.value.wire.id };
  });
  const allocated = new Set(rule.emit.flatMap(template => template.fields
    .filter(field => field.slot === 'as').map(field => field.value.v)));
  const outputBindings = describe(output, rule.emit.indexOf(output), binding);
  outputBindings.unbound = outputBindings.unbound.filter(name => !allocated.has(name));
  const blocked = missing.some(item => item.status === 'conflicting_address')
    || collections.some(item => ['over', 'stale', 'binding_conflict'].includes(item.status))
    || guards.some(item => item.status === 'blocking');
  const status = blocked ? 'blocked' : incomplete || outputBindings.unbound.length ? 'incomplete' : 'premises_satisfied';
  return { status, output: outputBindings, matched, missing, collections, guards, bindings: Object.fromEntries(binding) };
}

function sameBinding(left, right) {
  return Object.entries(left).every(([name, value]) =>
    Object.hasOwn(right, name) && JSON.stringify(value) === JSON.stringify(right[name]));
}

function subsumes(left, right) {
  if (left.status !== right.status || left.missing.length > right.missing.length) return false;
  if (!sameBinding(right.bindings, left.bindings)) return false;
  if (!right.matched.every(witness => left.matched.some(other =>
    other.position === witness.position && other.witness === witness.witness))) return false;
  if (!left.missing.every(gap => right.missing.some(other => other.position === gap.position && other.status === gap.status))) return false;
  const statuses = rows => rows.map(item => [item.status, item.witness, item.witnesses, item.projected]);
  return JSON.stringify(statuses(left.collections)) === JSON.stringify(statuses(right.collections))
    && JSON.stringify(statuses(left.guards)) === JSON.stringify(statuses(right.guards));
}

function inspectProducer(producer, rule, output, snapshot, count, anchor) {
  const visited = new Set();
  function walk(position, binding, matched, skipped, anchoredPosition) {
    count();
    const key = JSON.stringify([output.type, rule.id, position, anchoredPosition, [...binding], matched.map(w => w.witness), skipped]);
    if (visited.has(key)) return;
    visited.add(key);
    const pattern = rule.when[position];
    if (!pattern) {
      const result = assess(rule, output, snapshot, { binding, matched, skipped }, count);
      if (!result) return;
      const compare = (left, right) => {
        count();
        return subsumes(left, right);
      };
      if (producer.alternatives.some(other => compare(other, result))) return;
      producer.alternatives = producer.alternatives.filter(other => !compare(result, other));
      producer.alternatives.push(result);
      return;
    }
    const required = position === anchoredPosition;
    for (const match of snapshot.match(pattern, binding, count, required ? anchor.id : undefined)) {
      const witness = { ...describe(pattern, position, match.binding), witness: match.wire.id };
      walk(position + 1, match.binding, [...matched, witness], skipped, anchoredPosition);
    }
    if (!required) walk(position + 1, binding, matched, [...skipped, position], anchoredPosition);
  }
  if (anchor) {
    for (const [position, pattern] of rule.when.entries()) {
      if (pattern.type === anchor.type) walk(0, new Map(), [], [], position);
    }
  } else {
    walk(0, new Map(), [], [], -1);
  }
  producer.complete = true;
}

/** Explain local support for emit templates without executing or extending the circuit. */
export function inspectGraphPremises(wires, rules, outputType, { earlier = wires, anchor, maxChecks = 10000, maxMilliseconds = 50 } = {}) {
  if (!Number.isSafeInteger(maxChecks) || maxChecks < 1 || !Number.isFinite(maxMilliseconds) || maxMilliseconds <= 0) {
    throw new TypeError('Expected positive inspection check and time limits');
  }
  const deadline = performance.now() + maxMilliseconds;
  const snapshot = graphRuleSnapshot(wires, earlier);
  const anchorWire = snapshot.get(anchor);
  if (anchor !== undefined && !anchorWire) throw new TypeError('Inspection anchor must name an existing witness');
  const entries = rules.flatMap(rule => rule.emit.filter(output => output.type === outputType).map(output => ({
    rule, output, producer: {
      rule: rule.id, stage: rule.stage, output: describe(output, rule.emit.indexOf(output), new Map()),
      complete: false, alternatives: [], supported: !rule.update.length && !rule.consume.length
        && !rule.emit.some(template => template.fields.some(field => field.slot === 'at')),
    },
  })));
  let checks = 0;
  let budgetExhausted = false;
  const count = () => {
    if (checks === maxChecks || performance.now() >= deadline) throw budgetReached;
    checks++;
  };
  for (const { rule, output, producer } of entries) {
    if (!producer.supported) continue;
    try {
      inspectProducer(producer, rule, output, snapshot, count, anchorWire);
    } catch (error) {
      if (error !== budgetReached) throw error;
      budgetExhausted = true;
      break;
    }
  }
  const complete = entries.every(({ producer }) => producer.complete);
  return { outputType, complete, status: budgetExhausted ? 'budget_exhausted' : complete ? 'complete' : 'unsupported_effects',
    checks, producers: entries.map(({ producer }) => producer) };
}
