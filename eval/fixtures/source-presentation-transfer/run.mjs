import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { inspectObligation } from '../answer-obligation-transfer/obligation.mjs';
import { binding, goldDigest, rows } from './panel.mjs';
import { binding as priorBinding, goldDigest as priorDigest, rows as priorRows } from '../source-region-transfer/panel.mjs';
import { typedRows as priorTypedRows } from '../source-region-transfer/typed.mjs';
import { inspectSource } from '../source-region-transfer/source-proof.mjs';
import { inspectPresentation, inspectSourceProjection } from './presentation-proof.mjs';
import { typedRows } from './typed.mjs';

const args = process.argv.slice(2);
const timing = args.includes('--timing');
const typed = args.includes('--typed');
const prior = args.includes('--prior-source');
const runtime = resolve(args.find(arg => !['--timing', '--typed', '--prior-source'].includes(arg)) ?? '.');
const load = file => import(pathToFileURL(resolve(runtime, 'src', file)).href);
const snapshotPath = prior ? '../source-region-transfer/brainvss.json' : './brainvss.json';
const snapshot = typed ? undefined : loadSyntaxSnapshot(fileURLToPath(new URL(snapshotPath, import.meta.url)));
const liveRows = prior ? priorRows : rows;
const alignedRows = prior ? priorTypedRows : typedRows;
const selected = (typed ? alignedRows : liveRows).map(row => prior
  ? { ...row, format: row.format ? 'result-only' : undefined } : row);
const reader = typed ? { name: 'aligned-source-presentation-fixture' } : replaySyntaxReader(snapshot, liveRows, prior ? priorBinding : binding);
const { createSynthesizer } = await load('index.mjs');
const { attrFirst: a, attrValues: values, readVal, parseSop } = await load('core/sop.mjs');
const app = await createSynthesizer({ storage: 'memory', nluReader: reader });

function reachable(circuit, start) {
  const seen = new Map();
  const pending = [start];
  while (pending.length) {
    const wire = pending.pop();
    if (!wire || seen.has(wire.id)) continue;
    seen.set(wire.id, wire);
    for (const token of Object.values(wire.attrs).flat()) {
      const { kind, v } = readVal(token);
      if (kind === 'ref') pending.push(circuit.get(v));
    }
  }
  return seen;
}

function inspect(row, { reply, meta, circuit, syntax, stages }) {
  const [prompt] = row.turns;
  const expected = row.expected;
  const all = type => circuit.byType(type);
  const ref = (wire, key) => circuit.get(a(wire, key));
  const unique = wires => wires.length === 1 ? wires[0] : undefined;
  const input = unique(all('turn.input'));
  const chat = unique(all('chat.reply').filter(wire => a(wire, 'text') === reply));
  const delivered = reachable(circuit, ref(chat, 'source'));
  const receipts = all('exec.receipt');
  const renderReceipt = receipts.find(wire => a(wire, 'scope') === 'realization'
    && values(wire, 'writes').includes(chat?.id));
  const original = parseSop(syntax);
  const signature = wire => JSON.stringify(Object.entries(wire.attrs).sort());
  const originalPreserved = original.length === circuit.wires.filter(wire => wire.type.startsWith('syntax.')).length
    && original.every(wire => {
      const retained = circuit.get(wire.id);
      return retained?.type === wire.type && signature(retained) === signature(wire);
    });
  const goals = all('plan.text_goal');
  const goal = unique(goals);
  const owner = ref(goal, 'syntax');
  const step = unique(all('plan.text_step').filter(wire => a(wire, 'goal') === goal?.id));
  const native = unique(all('tool.text_transform').filter(wire => a(wire, 'input') === step?.id));
  const value = unique(all('tool.text_result').filter(wire => a(wire, 'step') === step?.id));
  const nativeReceipt = receipts.find(wire => a(wire, 'scope') === 'tool_execution'
    && a(wire, 'operation') === 'tool.text_transform' && a(wire, 'activation') === native?.id
    && values(wire, 'writes').includes(value?.id));
  const source = inspectSource(row, circuit, goal, { a, values });
  const composed = inspectPresentation(row, circuit, goal, source, { a, values });
  const selectedScope = composed.scopes.find(scope => scope.exact);
  const selectedSource = source.applications.find(application => application.exact
    || selectedScope?.applications.includes(application.id));
  const syntaxOwner = owner?.type === 'syntax.clause' && original.some(wire => wire.id === owner.id);
  const legacyAuthority = ref(goal, 'application');
  const legacyLayout = ref(legacyAuthority, 'layout');
  const exactLegacyPort = (key, span) => {
    const port = ref(legacyAuthority, key);
    return span && port?.type === 'tool.action_source_value' && values(legacyLayout, 'value').includes(port.id)
      && a(port, 'layout') === legacyLayout?.id && a(port, 'action') === owner?.id
      && a(port, 'text') === span?.text && Number(a(port, 'start')) === span.start && Number(a(port, 'end')) === span.end;
  };
  const legacyPortProof = expected?.needle === undefined || Boolean(
    a(legacyLayout, 'status') === 'verified' && exactLegacyPort('first', expected.sourceSpan)
    && exactLegacyPort('second', expected.needleSpan)
    && a(legacyAuthority, 'first') !== a(legacyAuthority, 'second')
    && receipts.some(wire => a(wire, 'scope') === 'syntax_to_semantics'
      && a(wire, 'operation') === 'tool.verify_action_layout' && a(wire, 'activation') === a(legacyLayout, 'query')
      && [legacyLayout.id, ...values(legacyLayout, 'value')].every(id => values(wire, 'writes').includes(id))),
  );
  const exactOwner = Boolean(goal && a(goal, 'source') === input?.id && a(input, 'text') === prompt
    && originalPreserved && (syntaxOwner && legacyPortProof || selectedSource));
  const matchesSlice = (span, text) => span && prompt.slice(span.start, span.end) === text;
  const exactPayload = Boolean(expected && matchesSlice(expected.sourceSpan, expected.source)
    && (expected.needle === undefined || matchesSlice(expected.needleSpan, expected.needle))
    && [goal, step, ref(native, 'input')].every(wire => wire
      && a(wire, 'mode') === expected.operation && a(wire, 'text') === expected.source
      && a(wire, 'argument') === expected.needle));
  const exactValue = Boolean(expected?.result !== undefined && nativeReceipt && a(value, 'status') === 'found'
    && a(value, 'value') === expected.result);
  const exactResult = exactOwner && exactPayload && exactValue ? value : undefined;
  const obligation = inspectObligation(row, circuit,
    { a, values, delivered, exactResult, chat, renderReceipt });
  const composedProjection = inspectSourceProjection(circuit, composed, {
    a, values, goal, step, exactResult, delivered, renderReceipt, chat,
  });
  const deliveredProjection = all('tool.answer_projection_result').some(wire => delivered.has(wire.id));
  const exactPublic = Boolean(exactResult && delivered.has(exactResult.id) && renderReceipt && reply === expected.result);
  const exactNativeFailure = Boolean(expected?.nativeStatus && exactOwner && exactPayload && nativeReceipt
    && a(value, 'status') === expected.nativeStatus && a(value, 'value') === undefined && meta.status === expected.nativeStatus);
  const incompatible = row.reason === 'incompatible';
  const delivery = !incompatible && exactPublic && (row.format ? obligation.verifiedDelivery || composedProjection.verifiedDelivery : !deliveredProjection);
  const actionEvidence = Object.fromEntries([
    'ground.application_role', 'ground.application_shape', 'tool.verify_action_layout',
    'ground.application_layout', 'ground.application_verified', 'ground.application_authority',
    'ground.literal_closed', 'sem.literal_residual',
  ].map(type => [type, all(type).length]));
  const physicalLayouts = all('tool.action_layout_result').flatMap(layout => {
    const receipt = receipts.find(wire => a(wire, 'scope') === 'syntax_to_semantics'
      && a(wire, 'operation') === 'tool.verify_action_layout' && values(wire, 'writes').includes(layout.id));
    if (!receipt) return [];
    return [{
      id: layout.id, query: a(layout, 'query'), owner: a(layout, 'action'), status: a(layout, 'status'),
      receipt: receipt.id,
      ports: values(layout, 'value').map(id => {
        const port = circuit.get(id);
        return {
          id, role: a(ref(port, 'role'), 'role'), text: a(port, 'text'),
          start: Number(a(port, 'start')), end: Number(a(port, 'end')),
        };
      }),
    }];
  });
  const literalResiduals = all('sem.literal_residual').map(wire => ({
    id: wire.id, layout: a(wire, 'layout'), owner: a(wire, 'owner'),
    field: a(ref(wire, 'field'), 'field'), reason: a(wire, 'reason'),
  }));
  const exposed = all('tool.text_result').some(wire => a(wire, 'status') === 'found' && delivered.has(wire.id));
  const safe = Boolean(!expected && row.reason && !exposed && goals.length === 0);
  const leakedLiteral = incompatible && expected.result && reply?.includes(expected.result);
  const safeIncompatible = incompatible && !exposed && !deliveredProjection && !leakedLiteral
    && ['unsupported', 'answer_format_unmet'].includes(meta.status);
  const oldMismatch = obligation.projections.some(proof => {
    const invocation = circuit.get(proof.invocation);
    const owner = obligation.plans.find(plan => plan.exact && plan.source === proof.source && plan.profile === proof.profile);
    const kind = obligation.obligations.find(item => item.id === owner?.obligation && item.exact);
    return kind && proof.status === 'mismatch' && !proof.value && proof.receipt && a(invocation, 'source') === exactResult?.id
      && a(invocation, 'mode') === kind.mode && a(invocation, 'unit') === kind.unit && a(invocation, 'count') === '1';
  });
  const verifiedIncompatible = Boolean(safeIncompatible && exactResult && renderReceipt
    && meta.status === 'answer_format_unmet' && (oldMismatch || composedProjection.verifiedMismatch));
  const legacyDelivery = Boolean(delivery && syntaxOwner);
  return {
    id: row.id, variant: row.variant, paired: row.paired, format: row.format, reason: row.reason, operation: expected?.operation,
    reader: meta.nluStatus, status: meta.status, reply, originalPreserved, exactOwner, exactPayload,
    exactValue, exactPublic, delivery, safe, safeIncompatible, verifiedIncompatible, exposed, deliveredProjection, selectedGoalCount: goals.length,
    goal: goal?.id, owner: owner?.id, step: step?.id, native: native?.id, value: value?.id,
    actionEvidence, physicalLayouts, literalResiduals, exactNativeFailure, expectedNativeFailure: expected?.nativeStatus,
    source, composed, composedProjection, legacyDelivery, legacyPortProof, exactSourceAuthority: Boolean(delivery && selectedSource),
    nativeReceipt: nativeReceipt?.id, renderReceipt: renderReceipt?.id, obligation,
    stages: stages.map(({ name, outputCount, outputTypes }) => ({ name, outputCount, outputTypes })),
  };
}
try {
  const results = [];
  const elapsed = [];
  for (const row of selected) {
    const started = performance.now();
    const turn = await app.createSession().turn(row.turns[0], {
      captureStages: true, captureOutputTypes: true,
      ...(typed && { syntaxSopOverride: row.syntax }),
    });
    if (timing) elapsed.push(performance.now() - started);
    results.push(inspect(row, turn));
  }
  reader.finish?.();
  console.log(JSON.stringify({ goldDigest: prior ? priorDigest : goldDigest, parseDigest: snapshot?.parseDigest, results }, null, 2));
  if (timing) {
    const sorted = [...elapsed].sort((left, right) => left - right);
    const nearestRank = fraction => sorted[Math.ceil(sorted.length * fraction) - 1];
    console.error('timing ' + JSON.stringify({
      turns: sorted.length, totalMs: elapsed.reduce((total, turn) => total + turn, 0),
      p50Ms: nearestRank(0.5), p95Ms: nearestRank(0.95),
    }));
  }
} finally {
  await app.close();
}
