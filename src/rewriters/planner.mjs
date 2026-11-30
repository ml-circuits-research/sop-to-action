import { attrFirst } from '../core/sop.mjs';

/**
 * Explicit planner and recursive replanner operations over the Blackboard (`plan.goal`, `plan.step`, `plan.rewrite`).
 */
export function opPlanEmitStep({ circuit, args, wave, ruleName }) {
  const cap = args.cap;
  const order = Number(args.order ?? 1);
  if (!cap) return { summary: 'no cap' };

  const existing = circuit.byType('plan.step').some((s) => attrFirst(s, 'cap') === cap && attrFirst(s, 'status') !== 'cancelled');
  if (existing) return { summary: `step ${cap} already present` };

  const stepWire = circuit.makeWire(circuit.nextId('ps'), 'plan.step', {
    cap,
    order: String(order),
    status: 'pending',
    by_rule: ruleName,
  }, { cap: 'atom', order: 'atom', status: 'atom', by_rule: 'atom' });

  circuit.applyPatch({ add: [stepWire] }, { viaOp: 'plan.emit_step', viaRule: ruleName, wave });
  return { summary: `emit ${cap} (order=${order})` };
}

export function opPlanFinalizeInitial({ circuit, wave }) {
  const steps = circuit.byType('plan.step');
  const q = circuit.byType('turn.question')[0];
  const mode = q ? attrFirst(q, 'kind', 'open_remark') : 'open_remark';

  const goalWire = circuit.makeWire('pg1', 'plan.goal', {
    mode,
    status: 'solving',
    steps: steps.map((s) => `$${s.id}`),
  }, { mode: 'atom', status: 'atom', steps: 'ref' });

  circuit.applyPatch({ add: [goalWire] }, { viaOp: 'plan.finalize_initial', wave });
  return { summary: `goal=${mode} with ${steps.length} steps` };
}

export async function opPlanExecuteNextStep({ circuit, ctx, wave }) {
  const pending = circuit
    .byType('plan.step')
    .filter((s) => attrFirst(s, 'status') === 'pending')
    .sort((a, b) => Number(attrFirst(a, 'order', 99)) - Number(attrFirst(b, 'order', 99)));

  if (!pending.length) return { summary: 'no pending steps' };

  const step = pending[0];
  const cap = attrFirst(step, 'cap');
  const fn = ctx.rewriters[cap];
  if (!fn) {
    circuit.rewriteWire(step.id, { status: ['failed'], reason: [`"missing_cap_${cap}"`] }, { replace: false, wave });
    return { summary: `failed missing cap ${cap}` };
  }

  const res = await fn({ circuit, args: {}, ctx, wave, stepWire: step });
  circuit.rewriteWire(step.id, { status: ['done'] }, { replace: false, wave });
  return { summary: `${cap} -> ${res?.summary || 'done'}` };
}

export function opMetaReplan({ circuit, args, wave, ruleName }) {
  const reason = args.reason || 'adaptive_rewrite';
  const cap = args.cap;
  const metaWire = circuit.byType('turn.meta')[0];

  // Guard against duplicate rewrites with the same reason
  if (circuit.byType('plan.rewrite').some((r) => attrFirst(r, 'reason') === reason)) {
    if (metaWire) circuit.rewriteWire(metaWire.id, { replan_done: ['true'] }, { replace: false, wave });
    return { summary: `skip duplicate replan(${reason})` };
  }

  const added = [];

  if (reason === 'unknown_entity') {
    // Cancel speculative open_chat steps if present and force honest_unknown
    for (const s of circuit.byType('plan.step')) {
      if (attrFirst(s, 'cap') === 'solve.open_chat' && attrFirst(s, 'status') === 'done') {
        circuit.rewriteWire(s.id, { status: ['superseded'] }, { replace: false, wave });
      }
    }
  }

  const rewriteWire = circuit.makeWire(circuit.nextId('rw'), 'plan.rewrite', {
    reason,
    new_cap: cap,
    by_rule: ruleName,
  }, { reason: 'atom', new_cap: 'atom', by_rule: 'atom' });
  added.push(rewriteWire);

  if (cap) {
    const already = circuit.byType('plan.step').some((s) => attrFirst(s, 'cap') === cap && attrFirst(s, 'status') === 'pending');
    if (!already) {
      const nextOrder = circuit.byType('plan.step').length + 1;
      added.push(circuit.makeWire(circuit.nextId('ps'), 'plan.step', {
        cap,
        order: String(nextOrder),
        status: 'pending',
        via_rewrite: `$${rewriteWire.id}`,
      }, { cap: 'atom', order: 'atom', status: 'atom', via_rewrite: 'ref' }));
    }
  }

  // Mark replan_done on terminal replan rewrites so we don't loop infinitely on the same condition,
  // while still allowing subsequent replan rules on the next pass if needed.
  if (reason === 'memory_serendipity_bridge' || reason === 'unknown_entity') {
    if (metaWire) circuit.rewriteWire(metaWire.id, { replan_done: ['true'] }, { replace: false, wave });
  }

  circuit.applyPatch({ add: added }, { viaOp: 'meta.replan', viaRule: ruleName, wave });
  return { summary: `replan(${reason}) -> +${cap}` };
}

export function opPlanMarkReplanDone({ circuit, wave }) {
  const metaWire = circuit.byType('turn.meta')[0];
  if (metaWire) {
    circuit.rewriteWire(metaWire.id, { replan_done: ['true'] }, { replace: false, wave });
  }
  return { summary: 'replan_done=true' };
}
