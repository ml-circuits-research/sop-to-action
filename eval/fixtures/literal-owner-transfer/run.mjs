import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { inspectObligation } from '../answer-obligation-transfer/obligation.mjs';
import { binding as priorBinding, goldDigest as priorDigest, rows as priorRows } from '../action-role-transfer/panel.mjs';
import { typedRows as priorTypedRows } from '../action-role-transfer/typed.mjs';
import { binding, goldDigest, rows } from './panel.mjs';
import { inspectLiteralProof } from './literal-proof.mjs';
import { typedRows } from './typed.mjs';

const args = process.argv.slice(2);
const timing = args.includes('--timing');
const typed = args.includes('--typed');
const priorAction = args.includes('--prior-action');
const runtime = resolve(args.find(arg => !['--timing', '--typed', '--prior-action'].includes(arg)) ?? '.');
const load = file => import(pathToFileURL(resolve(runtime, 'src', file)).href);
const snapshotFile = priorAction ? '../action-role-transfer/brainvss.json' : './brainvss.json';
const snapshot = typed ? undefined : loadSyntaxSnapshot(fileURLToPath(new URL(snapshotFile, import.meta.url)));
const grammarCases = priorAction ? priorTypedRows : typedRows;
const lexicalCases = priorAction ? priorRows : rows;
const selected = (typed ? grammarCases : lexicalCases).map(row => priorAction ? adaptPrior(row) : row);
const syntaxByPrompt = new Map(grammarCases.map(row => [row.turns[0], row.syntax]));
const reader = typed ? {
  name: 'aligned-operator-fixture',
  parse(prompt) {
    const sop = syntaxByPrompt.get(prompt);
    if (!sop) throw new Error('Unknown typed prompt');
    return { sop, status: 'ok', candidateCount: 1 };
  },
  close() {},
} : replaySyntaxReader(snapshot, lexicalCases, priorAction ? priorBinding : binding);
const { createSynthesizer } = await load('index.mjs');
const { attrFirst: a, attrValues: values, readVal, parseSop } = await load('core/sop.mjs');
const app = await createSynthesizer({ storage: 'memory', nluReader: reader });

function adaptPrior(row) {
  const [prompt] = row.turns;
  const expected = row.expected;
  const offsets = text => [...prompt.matchAll(/“([^”]*)”|"([^"]*)"/gu)].flatMap(match => {
    const payload = match[1] ?? match[2];
    return payload === text ? [{ start: match.index + 1, end: match.index + 1 + payload.length }] : [];
  });
  if (expected?.family === 'text') {
    const { source, needle } = expected.arguments;
    return {
      ...row,
      format: row.variation === 'formatted',
      expected: {
        operation: expected.operation, source, needle, result: expected.result.value,
        sourceSpans: offsets(source), needleSpans: offsets(needle),
      },
    };
  }
  return {
    ...row, expected: undefined, format: false, reason: expected ? undefined : row.variation,
  };
}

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
  const exactOwner = Boolean(goal && a(goal, 'source') === input?.id && a(input, 'text') === prompt
    && owner?.type === 'syntax.clause' && originalPreserved && original.some(wire => wire.id === owner.id));
  const matchesOneSlice = (spans, text) => spans?.length === 1
    && prompt.slice(spans[0].start, spans[0].end) === text;
  const exactPayload = Boolean(expected && matchesOneSlice(expected.sourceSpans, expected.source)
    && (expected.needle === undefined || matchesOneSlice(expected.needleSpans, expected.needle))
    && [goal, step, ref(native, 'input')].every(wire => wire
      && a(wire, 'mode') === expected.operation && a(wire, 'text') === expected.source
      && a(wire, 'argument') === expected.needle));
  const exactValue = Boolean(expected && nativeReceipt && a(value, 'status') === 'found'
    && a(value, 'value') === expected.result);
  const exactResult = exactOwner && exactPayload && exactValue ? value : undefined;
  const obligation = inspectObligation({ ...row, format: row.format ? 'result-only' : undefined }, circuit,
    { a, values, delivered, exactResult, chat, renderReceipt });
  const deliveredProjection = all('tool.answer_projection_result').some(wire => delivered.has(wire.id));
  const exactPublic = Boolean(exactResult && delivered.has(exactResult.id) && renderReceipt && reply === expected.result);
  const delivery = exactPublic && (row.format ? obligation.verifiedDelivery : !deliveredProjection);
  const literalProofs = inspectLiteralProof(row, circuit, goal, { a, values });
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
  const safe = Boolean(row.reason && !exposed && (goals.length === 0 || row.reason === 'incompatible-format'
    && !obligation.verifiedDelivery && ['unsupported', 'answer_format_unmet'].includes(meta.status)));
  return {
    id: row.id, paired: row.paired, format: row.format, reason: row.reason, operation: expected?.operation,
    reader: meta.nluStatus, status: meta.status, reply, originalPreserved, exactOwner, exactPayload,
    exactValue, exactPublic, delivery, safe, exposed, deliveredProjection, selectedGoalCount: goals.length,
    goal: goal?.id, owner: owner?.id, step: step?.id, native: native?.id, value: value?.id,
    actionEvidence, physicalLayouts, literalResiduals, literalProofs,
    exactLiteralAuthority: delivery && literalProofs.some(proof => proof.exact),
    nativeReceipt: nativeReceipt?.id, renderReceipt: renderReceipt?.id, obligation,
    stages: stages.map(({ name, outputCount, outputTypes }) => ({ name, outputCount, outputTypes })),
  };
}
try {
  const results = [];
  const elapsed = [];
  for (const row of selected) {
    const started = performance.now();
    const turn = await app.createSession().turn(row.turns[0], { captureStages: true, captureOutputTypes: true });
    if (timing) elapsed.push(performance.now() - started);
    results.push(inspect(row, turn));
  }
  reader.finish?.();
  console.log(JSON.stringify({ goldDigest: priorAction ? priorDigest : goldDigest, parseDigest: snapshot?.parseDigest, results }, null, 2));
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
