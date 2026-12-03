import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues } from '../../kernel/src/sop.mjs';

const byType = (wires, type) => wires.filter((wire) => wire.type === type);
const firstType = (wires, type) => wires.find((wire) => wire.type === type);
const ordered = (values) => [...new Set(values)].sort();
const signature = (values) => JSON.stringify(ordered(values));
const solved = (state, target) => target.every((symbol) => state.has(symbol));
const notReady = new Set(['state_unreachable', 'state_limit', 'state_invalid']);

function transition(wire, domain) {
  if (attrFirst(wire, 'domain') !== domain) return null;
  const requires = attrValues(wire, 'requires');
  const adds = attrValues(wire, 'adds');
  const removes = attrValues(wire, 'removes');
  const priority = Number(attrFirst(wire, 'priority'));
  if ((!adds.length && !removes.length) || removes.some((symbol) => adds.includes(symbol))
    || !Number.isInteger(priority) || priority < 0 || priority > 999) return null;
  return { id: wire.id, requires, adds, removes, priority };
}

function apply(state, action) {
  if (!action.requires.every((symbol) => state.has(symbol))) return null;
  const next = new Set(state);
  for (const symbol of action.removes) next.delete(symbol);
  for (const symbol of action.adds) next.add(symbol);
  return next;
}

function bounds(policy) {
  if (!policy) return null;
  const limit = {
    actions: Number(attrFirst(policy, 'max_actions')),
    states: Number(attrFirst(policy, 'max_states')),
    steps: Number(attrFirst(policy, 'max_steps')),
  };
  return Object.entries({ actions: 128, states: 512, steps: 16 }).every(([key, maximum]) =>
    Number.isInteger(limit[key]) && limit[key] >= 1 && limit[key] <= maximum) ? limit : null;
}

function compareActions(left, right) {
  return left.priority - right.priority || (left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
}

function pathTo(node) {
  const path = [];
  for (let current = node; current.previous; current = current.previous) path.push(current);
  return path.reverse();
}

function search(start, target, actions, limit) {
  const initial = { state: start, depth: 0 };
  if (solved(start, target)) return { status: 'ready', path: [] };
  const pending = [initial];
  const visited = new Set([signature(start)]);
  let clipped = false;

  // Breadth first finds a shortest plan. Ordering equally short paths by
  // action priority, then stable action ID, makes the result repeatable.
  for (let i = 0; i < pending.length; i++) {
    const current = pending[i];
    for (const action of actions) {
      const next = apply(current.state, action);
      if (!next) continue;
      const key = signature(next);
      if (visited.has(key)) continue;
      if (current.depth === limit.steps) {
        clipped = true;
        continue;
      }
      if (visited.size >= limit.states) return { status: 'state_limit' };
      visited.add(key);
      const successor = { state: next, depth: current.depth + 1, action, previous: current };
      if (solved(next, target)) return { status: 'ready', path: pathTo(successor) };
      pending.push(successor);
    }
  }
  return { status: clipped ? 'state_limit' : 'state_unreachable' };
}

export function searchStateSpace(inputs, node) {
  const goal = firstType(inputs, 'plan.artifact_goal');
  const binding = firstType(inputs, 'plan.actor_binding');
  const problem = firstType(inputs, 'state.problem');
  const policy = bounds(firstType(inputs, 'state.search_policy'));
  const definitions = byType(inputs, 'state.action');
  const domain = attrFirst(problem, 'domain');
  const target = attrValues(problem, 'target');
  let outcome = { status: 'state_invalid' };
  if (policy && target.length && attrFirst(binding, 'goal') === goal.id && attrFirst(binding, 'domain') === domain) {
    if (definitions.length > policy.actions) {
      outcome = { status: 'state_limit' };
    } else {
      const actions = definitions.map((wire) => transition(wire, domain));
      if (actions.every(Boolean)) {
        outcome = search(new Set(attrValues(problem, 'initial')), target, actions.sort(compareActions), policy);
      }
    }
  }
  const circuit = new Circuit();
  const planId = node.id + '.plan';
  const steps = [];
  for (const [index, item] of (outcome.path ?? []).entries()) {
    steps.push(circuit.makeWire(node.id + '.step.' + (index + 1), 'plan.state_step', {
      plan: planId, action: item.action.id, ordinal: index + 1, previous: steps.at(-1)?.id,
      before: ordered(item.previous.state), after: ordered(item.state),
    }, { plan: 'ref', action: 'ref', previous: 'ref' }));
  }
  const plan = circuit.makeWire(planId, 'plan.state_plan', {
    goal: goal.id, binding: binding.id, problem: problem.id, status: outcome.status, step: steps.map(({ id }) => id),
  }, { goal: 'ref', binding: 'ref', problem: 'ref', step: 'ref' });
  return { add: [...steps, plan] };
}

function replay(plan, problem, binding, steps, definitions) {
  const domain = attrFirst(problem, 'domain');
  const target = attrValues(problem, 'target');
  if (attrFirst(plan, 'problem') !== problem.id || attrFirst(plan, 'binding') !== binding.id
    || attrFirst(binding, 'domain') !== domain || attrFirst(binding, 'goal') !== attrFirst(plan, 'goal')
    || !target.length) return { status: 'state_invalid' };

  const status = attrFirst(plan, 'status');
  const expected = attrValues(plan, 'step');
  if (notReady.has(status)) {
    return { status: expected.length || steps.length ? 'state_invalid' : status };
  }
  if (status !== 'ready' || steps.length !== expected.length || steps.length > 16) return { status: 'state_invalid' };

  const actions = new Map(definitions.map((wire) => [wire.id, wire]));
  let current = new Set(attrValues(problem, 'initial'));
  for (const [index, step] of steps.entries()) {
    const actionWire = actions.get(attrFirst(step, 'action'));
    const action = actionWire && transition(actionWire, domain);
    if (step.id !== expected[index] || attrFirst(step, 'plan') !== plan.id
      || Number(attrFirst(step, 'ordinal')) !== index + 1
      || attrFirst(step, 'previous') !== steps[index - 1]?.id
      || !action || signature(current) !== signature(attrValues(step, 'before'))) return { status: 'state_invalid' };
    const next = apply(current, action);
    if (!next || signature(next) === signature(current)
      || signature(next) !== signature(attrValues(step, 'after'))) return { status: 'state_invalid' };
    current = next;
  }
  return solved(current, target) ? { status: 'state_found', final: ordered(current) } : { status: 'state_invalid' };
}

export function executeStatePlan(inputs, node) {
  const plan = firstType(inputs, 'plan.state_plan');
  const problem = firstType(inputs, 'state.problem');
  const binding = firstType(inputs, 'plan.actor_binding');
  const steps = byType(inputs, 'plan.state_step');
  const { status, final } = replay(plan, problem, binding, steps, byType(inputs, 'state.action'));
  const result = new Circuit().makeWire(node.id + '.result', 'tool.state_result', {
    plan: plan.id, problem: problem.id, binding: binding.id, status, final,
    step: status === 'state_found' ? steps.map(({ id }) => id) : undefined,
  }, { plan: 'ref', problem: 'ref', binding: 'ref', step: 'ref' });
  return { add: [result] };
}
