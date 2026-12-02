import { attrFirst, attrValues } from '../core/sop.mjs';
import { materializePriorArtifact } from '../core/session-artifacts.mjs';
import { allowsImplicitPriorArtifact, ARTIFACT_KINDS, EMPTY_EXTRACTION_KIND, readBoundPayload, resolvePayload } from './text-tools.mjs';

const OPEN_STEPS = new Set(['identified', 'pending', 'executable', 'running', 'refining']);

function addArtifact({ circuit, wave }, attrs) {
  const wire = circuit.makeWire(circuit.nextId('ta'), 'text.artifact', attrs, {
    kind: 'atom', text: 'string', source_shard: 'string', origin: 'atom',
  });
  circuit.applyPatch({ add: [wire] }, { viaOp: 'plan.artifact_flow', wave });
  return wire;
}

function predecessor(circuit, step) {
  const explicit = attrFirst(step, 'input_step');
  if (explicit) return circuit.get(explicit);
  const order = Number(attrFirst(step, 'order'));
  const parent = attrFirst(step, 'parent');
  return circuit.byType('plan.step')
    .filter((candidate) => attrFirst(candidate, 'parent') === parent
      && Number(attrFirst(candidate, 'order')) < order
      && (attrValues(candidate, 'outputs').length || OPEN_STEPS.has(attrFirst(candidate, 'status'))))
    .sort((a, b) => Number(attrFirst(b, 'order')) - Number(attrFirst(a, 'order')))[0];
}

function bindInput({ circuit, ctx, wave, step, readsArtifact }) {
  if (attrValues(step, 'inputs').length) return readBoundPayload(circuit, step)?.text ? 'ready' : 'missing';
  const source = attrFirst(step, 'input_source', attrFirst(step, 'input_step') ? 'previous' : readsArtifact ? 'auto' : '');
  if (!source) return 'ready';
  let refs = [];
  if (source === 'previous') {
    const producer = predecessor(circuit, step);
    if (OPEN_STEPS.has(attrFirst(producer, 'status'))) return 'waiting';
    refs = attrValues(producer, 'outputs');
  } else {
    const turn = source === 'prior' ? null : circuit.byType('text.artifact').find((artifact) => attrFirst(artifact, 'origin') === 'turn');
    const raw = !turn && source !== 'prior' ? resolvePayload({ circuit, ctx, scope: 'turn' }) : null;
    if (turn || raw?.text) {
      const artifact = turn || addArtifact({ circuit, wave }, { kind: 'provided_text', text: raw.text, origin: 'turn' });
      refs = [artifact.id];
    } else if (source === 'prior' || (source === 'auto' && allowsImplicitPriorArtifact(ctx.text))) {
      const artifact = materializePriorArtifact({ circuit, ctx, wave });
      if (artifact) refs = [artifact.id];
    }
  }
  if (refs.length) {
    circuit.rewriteWire(step.id, { inputs: refs.map((ref) => `$${ref}`) }, { replace: false, viaOp: 'plan.artifact_flow', wave });
  }
  return readBoundPayload(circuit, step)?.text ? 'ready' : 'missing';
}

function outputRefs({ circuit, wave, beforeFindings, beforeArtifacts, additionalKinds }) {
  const emitted = circuit.byType('text.artifact').filter((wire) =>
    !beforeArtifacts.has(wire.id) && attrFirst(wire, 'origin') === 'step');
  if (emitted.length) return emitted.map((wire) => `$${wire.id}`);
  const findings = circuit.activeByType('solve.finding').filter((wire) => {
    const kind = attrFirst(wire, 'kind');
    return !beforeFindings.has(wire.id) && kind !== EMPTY_EXTRACTION_KIND && (ARTIFACT_KINDS.has(kind) || additionalKinds.includes(kind));
  });
  if (!findings.length) return [];
  const artifact = addArtifact({ circuit, wave }, {
    kind: attrFirst(findings[0], 'kind'),
    text: findings.map((wire) => attrFirst(wire, 'text', '')).join('\n'),
    source_shard: attrFirst(findings[0], 'source_shard'),
    origin: 'step',
  });
  const ref = `$${artifact.id}`;
  for (const finding of findings) {
    circuit.rewriteWire(finding.id, { artifact: [ref] }, { replace: false, viaOp: 'plan.artifact_flow', wave });
  }
  return [ref];
}

/** Execute one step by identity, with a materialized input and immutable artifact outputs. */
export function executePlannedStep({ circuit, ctx, wave, step, declaration }) {
  const cap = attrFirst(step, 'cap');
  const op = ctx.rewriters?.[cap];
  if (!op || !['identified', 'pending', 'executable'].includes(attrFirst(step, 'status', 'pending'))) {
    return { summary: `step ${cap} is not executable`, executed: false };
  }
  const readsArtifact = declaration?.reads?.includes('text.artifact');
  const binding = bindInput({ circuit, ctx, wave, step, readsArtifact });
  if (binding === 'waiting') return { summary: `${cap} waits for its artifact producer`, executed: false, waiting: true };
  if (binding === 'missing') {
    circuit.rewriteWire(step.id, { status: ['blocked'], reason: ['"artifact_input_unavailable"'] }, { replace: false, wave });
    return { summary: `${cap} has no bound artifact input`, executed: false, blocked: true };
  }

  const args = Object.fromEntries(Object.keys(step.attrs)
    .filter((key) => key.startsWith('arg.'))
    .map((key) => [key.slice(4), attrFirst(step, key)]));
  const beforeFindings = new Set(circuit.byType('solve.finding').map((wire) => wire.id));
  const beforeArtifacts = new Set(circuit.byType('text.artifact').map((wire) => wire.id));
  circuit.rewriteWire(step.id, { status: ['running'] }, { replace: false, wave });
  const finish = (result) => {
    const outputs = outputRefs({ circuit, wave, beforeFindings, beforeArtifacts, additionalKinds: declaration?.artifactKinds || [] });
    circuit.rewriteWire(step.id, { status: ['done'], ...(outputs.length ? { outputs } : {}) }, { replace: false, wave });
    return { summary: `${cap} -> ${result?.summary || 'done'}`, executed: true, cap };
  };
  const fail = (error) => {
    circuit.rewriteWire(step.id, { status: ['failed'], reason: ['"op_execution_failed"'] }, { replace: false, wave });
    throw error;
  };
  try {
    const result = op({ circuit, args, ctx, wave, stepWire: step });
    return result?.then ? result.then(finish, fail) : finish(result);
  } catch (error) {
    return fail(error);
  }
}
