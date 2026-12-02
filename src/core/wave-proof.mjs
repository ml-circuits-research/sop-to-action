import { attrFirst, attrValues, readVal } from './sop.mjs';
import { replayWaves } from './wave-executor.mjs';

function normalizedWire(wire) {
  if (!wire) return null;
  return JSON.stringify([wire.id, wire.type, Object.entries(wire.attrs).sort(([a], [b]) => a.localeCompare(b))]);
}

function equalStores(left, right) {
  if (left.length !== right.length) return false;
  const expected = new Map(right.map((wire) => [wire.id, normalizedWire(wire)]));
  return expected.size === right.length && left.every((wire) => normalizedWire(wire) === expected.get(wire.id));
}

function referencedIds(wire) {
  return [...new Set(Object.values(wire.attrs).flat().map(readVal)
    .filter((value) => value.kind === 'ref').map((value) => value.v))];
}

function version(wire, key, writer = null, parents = [], rule = null) {
  return { key, wire, writer, parents: new Set(parents), rule, dangling: [] };
}

function graphEvidence({ firing, node, inputs, writer, report, derived }) {
  if (firing.type !== 'exec.graph' && attrFirst(node, 'interface') !== 'graph_rewrite') return null;
  if (!Array.isArray(firing.evidence)) {
    report('graph_evidence_missing');
    return null;
  }
  const start = new Map(inputs.map((item) => [item.wire.id, item]));
  const facts = new Map(start);
  for (const [index, activation] of firing.evidence.entries()) {
    const witnesses = (activation.witnesses ?? []).map((id) => facts.get(id));
    if (witnesses.includes(undefined)) report('graph_witness_unavailable');
    const witnessIds = new Set(activation.witnesses);
    for (const id of activation.consumed ?? []) {
      if (!facts.delete(id) || !witnessIds.has(id)) report('graph_consumption_unattributed', id);
    }
    for (const output of activation.produced ?? []) {
      if (facts.has(output.id)) report('graph_output_conflict', output.id);
      const item = version(output, `${writer}/${index}/${output.id}`, writer, witnesses.filter(Boolean), activation.rule);
      facts.set(output.id, item);
      derived.push(item);
    }
  }
  const replayedPatch = [
    ...firing.patch.add,
    ...firing.patch.rewrite,
    ...[...start.values()].map((item) => item.wire)
      .filter((wire) => !firing.patch.retract.includes(wire.id)
        && !firing.patch.rewrite.some((item) => item.id === wire.id)),
  ];
  if (!equalStores([...facts.values()].map((item) => item.wire), replayedPatch)) report('graph_patch_unattributed');
  return facts;
}

function wireLineage(reply, active) {
  if (!reply) return { status: 'missing' };
  const seen = new Set();
  const origins = new Set();
  const writers = new Set();
  const rules = new Set();
  const dangling = new Set();
  const frontier = [reply];
  while (frontier.length) {
    const item = frontier.pop();
    if (seen.has(item.key)) continue;
    seen.add(item.key);
    if (item.writer) writers.add(item.writer);
    else origins.add(item.wire.id);
    if (item.rule) rules.add(item.rule);
    for (const id of item.dangling) dangling.add(id);
    for (const parent of item.parents) frontier.push(parent);
    // Initial snapshots can carry already-resolved structural references.
    if (!item.writer) {
      for (const id of referencedIds(item.wire)) {
        if (active.has(id)) frontier.push(active.get(id));
      }
    }
  }
  return {
    status: reply.writer && !dangling.size ? 'attributed' : 'unattributed',
    wire: reply.wire.id,
    writer: reply.writer,
    origins: [...origins].sort(),
    firings: [...writers].sort(),
    graphRules: [...rules].sort(),
    dangling: [...dangling].sort(),
  };
}

function meaningfulTransfers(derived) {
  const meaningful = ({ wire }) => !wire.type.startsWith('exec.')
    && wire.type !== 'wire.diagnostic';
  return derived.filter(meaningful)
    .reduce((count, item) => count + [...item.parents].filter(meaningful).length, 0);
}

/** Structural validity of recorded command execution, independently of answer quality. */
export function auditWaveExecution({ input, execution = null, error = null, replyId, trackOutputs = [] }) {
  const failure = error?.message ?? (error ? String(error) : '');
  const conflict = /^(?:Conflicting producers|Conflicting next-wave writes)/u.test(failure);
  if (!execution) {
    return {
      status: conflict ? 'conflict' : 'error',
      firedInputsReady: null, outputsAttributable: null, replayEqual: null,
      selectedReply: { status: 'missing' },
      diagnostics: { error: failure },
    };
  }

  const { waves, wires, status, pending, diagnostics } = execution;
  const executable = new Set([...pending, ...waves.flatMap(({ firings }) => firings.map(({ id }) => id))]);
  let active = new Map(input.map((wire) => [wire.id, version(wire, `input/${wire.id}`)]));
  const original = new Map(active);
  const done = new Set();
  const problems = [];
  const derived = [];
  let inputProblems = 0;
  let outputProblems = 0;
  let written = 0;
  let fired = 0;
  let observations = 0;
  let receipts = 0;
  let replayEqual = false;

  try {
    replayEqual = equalStores(replayWaves(input, waves), wires);
  } catch (replayError) {
    problems.push({ issue: 'replay_failed', message: replayError.message });
  }
  if (!replayEqual) problems.push({ issue: 'replay_mismatch' });

  for (const wave of waves) {
    const next = new Map(active);
    for (const wire of wave.observations ?? []) {
      next.set(wire.id, version(wire, `observation/${wave.number}/${wire.id}`));
      observations += 1;
    }
    const emitted = [];
    for (const firing of wave.firings) {
      fired += 1;
      const node = active.get(firing.id)?.wire;
      const declared = attrValues(node, 'input');
      const inputs = firing.inputs.map((id) => active.get(id));
      if (!node || node.type !== firing.type || node.attrs.input?.some((raw) => readVal(raw).kind !== 'ref')
        || declared.length !== firing.inputs.length
        || declared.some((id, index) => id !== firing.inputs[index])
        || inputs.includes(undefined) || firing.inputs.some((id) => executable.has(id) && !done.has(id))) {
        inputProblems += 1;
        problems.push({ issue: 'firing_input_unready', wave: wave.number, node: firing.id });
      }

      const writer = `${wave.number}/${firing.id}`;
      const report = (issue, wire) => {
        outputProblems += 1;
        if (issue === 'graph_witness_unavailable') inputProblems += 1;
        problems.push({ issue, wave: wave.number, node: firing.id, ...(wire && { wire }) });
      };
      const graph = graphEvidence({ firing, node, inputs: inputs.filter(Boolean), writer, report, derived });
      if (firing.receipt) {
        const wire = firing.receipt;
        next.set(wire.id, version(wire, `${writer}/receipt`, writer));
        receipts += 1;
      }
      const outputs = [...firing.patch.add, ...firing.patch.rewrite];
      const emittedIds = new Set(outputs.map(({ id }) => id));
      for (const id of attrValues(node, 'output')) {
        if (!emittedIds.has(id)) report('declared_output_missing', id);
      }
      for (const id of firing.patch.retract) next.delete(id);
      for (const output of outputs) {
        written += 1;
        const previous = active.get(output.id);
        if (normalizedWire(output) === normalizedWire(previous?.wire)) continue;
        const item = graph?.get(output.id) ?? version(
          output, `${writer}/${output.id}`, writer, [...inputs.filter(Boolean), ...(previous ? [previous] : [])],
        );
        if (!graph?.has(output.id)) derived.push(item);
        next.set(output.id, item);
        emitted.push(item);
      }
    }

    for (const item of emitted) {
      for (const id of referencedIds(item.wire)) {
        const dependency = next.get(id) ?? active.get(id);
        if (dependency && dependency.key !== item.key) item.parents.add(dependency);
        if (!dependency) item.dangling.push(id);
      }
    }
    for (const firing of wave.firings) done.add(firing.id);
    active = next;
  }

  const replies = wires.filter((wire) => wire.type === 'chat.reply');
  const finalReply = replyId === undefined
    ? (replies.length === 1 ? replies[0] : undefined)
    : replies.find((wire) => wire.id === replyId);
  const matchingFinal = active.get(finalReply?.id);
  const selectedReply = finalReply?.type !== 'chat.reply' ? { status: 'missing' }
    : normalizedWire(finalReply) === normalizedWire(matchingFinal?.wire)
      ? wireLineage(matchingFinal, original)
      : { status: 'unattributed', wire: finalReply.id };
  const outputLineage = Object.fromEntries([...new Set(trackOutputs)].sort().map((id) => [
    id, wireLineage(active.get(id), original),
  ]));
  const replayConflict = problems.some(({ message }) => /^(?:Conflicting producers|Conflicting next-wave writes)/u.test(message || ''));
  return {
    status: replayConflict ? 'conflict' : status,
    firedInputsReady: fired ? inputProblems === 0 : null,
    outputsAttributable: written || !replayEqual || outputProblems ? replayEqual && outputProblems === 0 : null,
    replayEqual,
    selectedReply,
    ...(trackOutputs.length && { outputLineage }),
    counts: { waves: waves.length, firings: fired, written, observations, receipts, transfers: meaningfulTransfers(derived) },
    diagnostics: {
      pending: [...pending], unresolved: diagnostics.unresolved, cycles: diagnostics.cycles,
      noProgress: pending.length > 0 && (status === 'blocked' || status === 'cycle'),
      waveLimit: status === 'limit',
      ...(diagnostics.bound && { bound: diagnostics.bound }),
      ...(diagnostics.conflict && { conflict: diagnostics.conflict }),
      ...(diagnostics.requirement && { requirement: diagnostics.requirement }),
      problems,
    },
  };
}
