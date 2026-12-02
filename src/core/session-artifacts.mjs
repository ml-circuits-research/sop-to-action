import { attrFirst, attrValues } from './sop.mjs';

const MAX_PRIOR_TASKS = 12;
const MAX_WIRE_TURNS = 120;
const committedWireTurns = new WeakMap();

export function nextSessionTurnNumber(session) {
  return Math.max(session.turnCount ?? 0, session.history?.length ?? 0) + 1;
}

export function deliversText(reply, text) {
  const expected = String(text ?? '').trim().replace(/\s+/gu, ' ');
  if (!expected) return false;
  const delivered = String(reply ?? '').trim().replace(/\s+/gu, ' ');
  if (delivered === expected) return true;
  let position = -1;
  while ((position = delivered.indexOf(expected, position + 1)) !== -1) {
    const before = delivered[position - 1] || '';
    const after = delivered[position + expected.length] || '';
    if (!/[\p{L}\p{N}]/u.test(before) && !/[\p{L}\p{N}]/u.test(after)) return true;
  }
  return false;
}

export function replyFindingIds(circuit) {
  return [...new Set(attrValues(circuit.get('reply1'), 'moves')
    .flatMap((id) => attrValues(circuit.get(id), 'finding')))];
}

export function requestGoal(circuit) {
  return circuit.activeByType('plan.goal').find((goal) =>
    attrFirst(goal, 'kind') && attrValues(goal, 'intents').some((id) => circuit.get(id)?.type === 'turn.intent'));
}

export function captureDeliveredArtifact({ circuit, reply, turn, goal, legacyIds = [] }) {
  const findings = replyFindingIds(circuit).map((id) => circuit.get(id)).filter(Boolean);
  const canonical = findings.map((finding) => circuit.get(attrFirst(finding, 'artifact')))
    .find((artifact) => artifact?.type === 'text.artifact'
      && attrFirst(artifact, 'origin', 'step') === 'step'
      && attrFirst(artifact, 'reusable', 'true') !== 'false'
      && deliversText(reply, attrFirst(artifact, 'text')));
  const legacy = canonical ? [] : legacyIds.map((id) => circuit.get(id)).filter(Boolean);
  const text = canonical ? attrFirst(canonical, 'text') : legacy.map((wire) => attrFirst(wire, 'text')).join('\n');
  if (!deliversText(reply, text)) return null;
  const source = canonical ?? legacy[0];
  return {
    text, kind: attrFirst(source, 'kind'),
    sourceShard: attrFirst(source, 'source_shard', ''),
    sourceWire: source.id,
    sourceTurn: turn,
    ...(goal && { sourceGoal: goal.id }),
    status: 'delivered',
  };
}

export function captureTaskOutcome({ circuit, goal, reply, request, turn, artifact }) {
  if (!goal) return null;
  const intent = attrValues(goal, 'intents').map((id) => circuit.get(id))
    .find((wire) => wire?.type === 'turn.intent');
  const steps = attrValues(goal, 'steps').map((id) => circuit.get(id)).filter(Boolean);
  const states = new Set([attrFirst(goal, 'status'), ...steps.map((step) => attrFirst(step, 'status'))]);
  const outputs = new Set(steps.flatMap((step) => attrValues(step, 'outputs')));
  const completedOps = new Set(steps.filter((step) => attrFirst(step, 'status') === 'done')
    .map((step) => attrFirst(step, 'cap')).filter(Boolean));
  const delivered = Boolean(artifact) || replyFindingIds(circuit).some((id) => {
    const finding = circuit.get(id);
    return (outputs.has(id) || outputs.has(attrFirst(finding, 'artifact')) || completedOps.has(attrFirst(finding, 'source_op')))
      && deliversText(reply, attrFirst(finding, 'text'));
  });
  const status = states.has('blocked') ? 'blocked' : states.has('failed') ? 'failed'
    : delivered ? 'delivered' : 'undelivered';
  return {
    kind: attrFirst(goal, 'kind'),
    intent: attrFirst(intent, 'kind', ''),
    target: attrFirst(goal, 'topic', '') || attrFirst(intent, 'target', ''),
    request,
    sourceTurn: turn,
    sourceGoal: goal.id,
    status,
  };
}

/** Copy the explicit session deltas that the wire graph published. */
export function commitWireTurn(session, circuit) {
  const deltas = circuit.activeByType('wire.session_delta');
  if (!deltas.length) return null;
  const stateDeltas = deltas.filter((wire) => attrFirst(wire, 'kind') === 'state');
  const fragments = new Map(deltas.filter((wire) => attrFirst(wire, 'kind') !== 'state')
    .map((wire) => [attrFirst(wire, 'kind'), wire]));
  const turnDelta = fragments.get('turn');
  const replyId = attrFirst(turnDelta, 'reply');
  if (!turnDelta || replyId !== 'reply1' || fragments.size + stateDeltas.length !== deltas.length
    || deltas.some((wire) => attrFirst(wire, 'reply') !== replyId)) {
    throw new Error('Invalid wire session delta fragments');
  }
  const request = circuit.get(attrFirst(turnDelta, 'raw'));
  const reply = circuit.get(replyId);
  if (request?.type !== 'wire.raw' || reply?.type !== 'chat.reply') throw new Error('Invalid wire session turn references');
  const artifactDelta = fragments.get('artifact');
  const taskDelta = fragments.get('task');
  const artifact = circuit.get(attrFirst(artifactDelta, 'artifact'));
  const goal = circuit.get(attrFirst(taskDelta, 'task'));
  const intent = circuit.get(attrFirst(taskDelta, 'intent'));
  if ((artifactDelta && (artifact?.type !== 'text.artifact' || attrFirst(artifactDelta, 'status') !== 'delivered'))
    || (taskDelta && (goal?.type !== 'plan.goal' || intent?.type !== 'turn.intent' || !attrFirst(taskDelta, 'status')))) {
    throw new Error('Invalid wire session payload references');
  }
  const stateUpdates = new Map();
  for (const delta of stateDeltas) {
    const change = circuit.get(attrFirst(delta, 'state'));
    const key = attrFirst(change, 'key');
    const value = attrFirst(change, 'value');
    if (change?.type !== 'wire.state_change' || attrFirst(change, 'scope') !== 'session' || !key || !value
      || (stateUpdates.has(key) && stateUpdates.get(key) !== value)) {
      throw new Error('Invalid wire session state references');
    }
    stateUpdates.set(key, value);
  }
  session.history ??= [];
  const commits = committedWireTurns.get(circuit) ?? new WeakMap();
  committedWireTurns.set(circuit, commits);
  const priorCommit = commits.get(session);
  if (priorCommit) return session.history.find((entry) => entry.sourceTurn === priorCommit) ?? null;
  const sourceTurn = nextSessionTurnNumber(session);
  const userText = attrFirst(request, 'text', '');
  const replyText = attrFirst(reply, 'text', '');
  const lastArtifact = artifact && {
    kind: attrFirst(artifact, 'kind'), text: attrFirst(artifact, 'text'), sourceShard: attrFirst(artifact, 'source_shard', ''),
    sourceWire: artifact.id, sourceTurn, ...(goal && { sourceGoal: goal.id }), status: attrFirst(artifactDelta, 'status'),
  };
  const taskOutcome = goal && {
    kind: attrFirst(goal, 'kind'), intent: attrFirst(intent, 'kind'), target: attrFirst(goal, 'topic', ''),
    request: userText, sourceTurn, sourceGoal: goal.id, status: attrFirst(taskDelta, 'status'),
  };
  const stateChanges = Object.fromEntries([...stateUpdates].map(([key, value]) => [key, { value, sourceTurn }]));
  const entry = {
    userText, replyText, sourceTurn,
    ...(stateUpdates.size && { stateChanges }),
    ...(lastArtifact && { lastArtifact }), ...(taskOutcome && { taskOutcome }),
  };
  session.history.push(entry);
  if (session.history.length > MAX_WIRE_TURNS) session.history.splice(0, session.history.length - MAX_WIRE_TURNS);
  session.turnCount = sourceTurn;
  if (lastArtifact) session.lastArtifact = lastArtifact;
  if (stateUpdates.size) session.wireState = { ...session.wireState, ...stateChanges };
  commits.set(session, sourceTurn);
  return entry;
}

function eligible(artifact) {
  return artifact?.kind && typeof artifact.text === 'string' && artifact.text.trim()
    && (!artifact.status || artifact.status === 'delivered');
}

function priorArtifact(session) {
  const history = session?.history || [];
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const artifact = history[i].lastArtifact;
    if (eligible(artifact)) return { sourceTurn: history[i].sourceTurn ?? i + 1, ...artifact };
  }
  return eligible(session?.lastArtifact) ? session.lastArtifact : null;
}

export function materializePriorArtifact({ circuit, ctx, wave }) {
  const existing = circuit.byType('text.artifact').find((wire) => attrFirst(wire, 'origin') === 'prior');
  if (existing) return existing;
  const artifact = priorArtifact(ctx.session);
  if (!artifact) return null;
  const wire = circuit.makeWire(circuit.nextId('priorArtifact'), 'text.artifact', {
    kind: artifact.kind, text: artifact.text, source_shard: artifact.sourceShard || undefined,
    source_wire: artifact.sourceWire, source_turn: artifact.sourceTurn,
    source_goal: artifact.sourceGoal, status: 'delivered', origin: 'prior',
  }, { kind: 'atom', text: 'string', source_shard: 'string', source_wire: 'atom', source_turn: 'integer',
    source_goal: 'atom', status: 'atom', origin: 'atom' });
  return circuit.addWire(wire, { viaOp: 'memory.materialize', wave });
}

/** Copy bounded input facts from the session. This does not write back into history. */
export function materializeSessionInputs({ circuit, ctx, wave }) {
  const artifact = materializePriorArtifact({ circuit, ctx, wave });
  const history = ctx.session?.history || [];
  if (circuit.byType('mem.task').length) return;
  let emitted = 0;
  for (let i = history.length - 1; i >= 0 && emitted < MAX_PRIOR_TASKS; i -= 1) {
    const entry = history[i];
    const legacy = entry.task;
    if (!entry.taskOutcome && !legacy?.kind) continue;
    const task = entry.taskOutcome ?? {
      kind: legacy.kind, intent: legacy.kind, request: entry.userText,
      sourceTurn: entry.sourceTurn ?? i + 1, status: legacy.delivered ? 'delivered' : 'undelivered',
    };
    const isArtifactOfTask = task.status === 'delivered' && task.sourceTurn != null
      && String(task.sourceTurn) === attrFirst(artifact, 'source_turn')
      && task.sourceGoal === attrFirst(artifact, 'source_goal');
    const wire = circuit.makeWire(circuit.nextId('priorTask'), 'mem.task', {
      kind: task.kind, intent: task.intent || undefined, target: task.target || undefined,
      source_turn: task.sourceTurn, source_goal: task.sourceGoal, status: task.status,
      request: task.request, immediate: i === history.length - 1,
      artifact: isArtifactOfTask ? artifact.id : undefined,
    }, { kind: 'atom', intent: 'atom', target: 'string', source_turn: 'integer',
      source_goal: 'atom', status: 'atom', request: 'string', immediate: 'boolean', artifact: 'ref' });
    circuit.addWire(wire, { viaOp: 'memory.materialize', wave });
    emitted += 1;
  }
}

/** Materialize the latest committed value and revision for each session key. */
export function materializeWireState(circuit, session) {
  for (const [key, { value, sourceTurn }] of Object.entries(session?.wireState ?? {})) {
    const prior = circuit.makeWire(circuit.nextId('sessionValue'), 'wire.state_value',
      { key, value, source_turn: sourceTurn }, { key: 'atom', value: 'string', source_turn: 'integer' });
    circuit.addWire(prior, { viaOp: 'memory.materialize', wave: 0 });
  }
}
