import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { inspectObligation } from '../answer-obligation-transfer/obligation.mjs';
import { binding, goldDigest, rows } from './panel.mjs';
import { inspectIr } from './ir.mjs';
import { typedRows } from './typed.mjs';

const args = process.argv.slice(2);
const timing = args.includes('--timing');
const typed = args.includes('--typed');
const runtime = resolve(args.find(arg => !['--timing', '--typed'].includes(arg)) ?? '.');
const load = file => import(pathToFileURL(resolve(runtime, 'src', file)).href);
const snapshot = typed ? undefined : loadSyntaxSnapshot(fileURLToPath(new URL('./brainvss.json', import.meta.url)));
const selected = typed ? typedRows : rows;
const syntaxByPrompt = new Map(typedRows.map(row => [row.turns[0], row.syntax]));
const reader = typed ? {
  name: 'aligned-operator-fixture',
  parse(prompt) {
    const sop = syntaxByPrompt.get(prompt);
    if (!sop) throw new Error('Unknown typed prompt');
    return { sop, status: 'ok', candidateCount: 1 };
  },
  close() {},
} : replaySyntaxReader(snapshot, rows, binding);
const { createSynthesizer } = await load('index.mjs');
const { attrFirst: a, attrValues: values, readVal, parseSop } = await load('core/sop.mjs');
const app = await createSynthesizer({ storage: 'memory', nluReader: reader });
const byId = new Map(rows.map(row => [row.id, row]));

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

function planTree(circuit, node, trail = new Set()) {
  if (node?.type !== 'plan.arithmetic_node' || trail.has(node.id)) return null;
  const op = a(node, 'op');
  if (op === 'literal') return [op, a(node, 'literal')];
  const path = new Set([...trail, node.id]);
  return [op, planTree(circuit, circuit.get(a(node, 'left')), path),
    planTree(circuit, circuit.get(a(node, 'right')), path)];
}

function nativeTree(circuit, value, receipts, trail = new Set()) {
  if (value?.type !== 'tool.arithmetic_value' || trail.has(value.id)) return null;
  const action = circuit.get(a(value, 'source'));
  if (action?.type !== 'tool.arithmetic' || a(action, 'output') !== value.id
    || !receipts.some(receipt => a(receipt, 'activation') === action.id && values(receipt, 'writes').includes(value.id))) return null;
  const op = a(action, 'op');
  if (op === 'literal') return [op, a(action, 'literal')];
  const path = new Set([...trail, value.id]);
  const inputs = values(action, 'input');
  return inputs.length === 2 ? [op, ...inputs.map(id => nativeTree(circuit, circuit.get(id), receipts, path))] : null;
}

function inspect(row, { reply, meta, circuit, syntax, stages }) {
  const [prompt] = row.turns;
  const chat = circuit.byType('chat.reply').find(wire => a(wire, 'text') === reply);
  const delivered = reachable(circuit, circuit.get(a(chat, 'source')));
  const receipts = circuit.byType('exec.receipt');
  const toolReceipts = receipts.filter(wire => a(wire, 'scope') === 'tool_execution');
  const renderReceipt = receipts.find(wire => a(wire, 'scope') === 'realization' && values(wire, 'writes').includes(chat?.id));
  const goals = circuit.byType('plan.arithmetic_goal');
  const goal = goals.length === 1 ? goals[0] : undefined;
  const expression = circuit.get(a(goal, 'source'));
  const clause = circuit.get(a(expression, 'source'));
  const step = circuit.byType('plan.arithmetic_step').find(wire => a(wire, 'goal') === goal?.id
    && a(wire, 'root') === a(goal, 'root'));
  const mappings = circuit.byType('plan.arithmetic_mapping').filter(wire => a(wire, 'node') === a(goal, 'root'));
  const value = mappings.length === 1 ? circuit.get(a(mappings[0], 'value')) : undefined;
  const root = circuit.get(a(goal, 'root'));
  const plan = planTree(circuit, root);
  const native = nativeTree(circuit, value, toolReceipts);
  const exactPlan = Boolean(row.tree && JSON.stringify(plan) === JSON.stringify(row.tree));
  const exactNative = Boolean(row.tree && JSON.stringify(native) === JSON.stringify(row.tree));
  const expressionText = a(expression, 'text');
  const input = circuit.byType('turn.input');
  const core = byId.get(row.paired)?.turns[0] ?? prompt;
  const originalSyntax = parseSop(syntax);
  const signature = wire => JSON.stringify(Object.entries(wire.attrs).sort());
  const originalPreserved = originalSyntax.length === circuit.wires.filter(wire => wire.type.startsWith('syntax.')).length
    && originalSyntax.every(original => {
      const retained = circuit.get(original.id);
      return retained?.type === original.type && signature(retained) === signature(original);
    });
  const scope = Boolean(input.length === 1 && a(input[0], 'text') === prompt
    && expression?.type === 'ground.expression' && clause?.type === 'syntax.clause' && originalPreserved
    && originalSyntax.some(original => original.id === clause.id)
    && expressionText && core.includes(expressionText) && prompt.startsWith(core));
  const numerator = a(value, 'numerator');
  const denominator = a(value, 'denominator');
  const exactValue = Boolean(row.expected !== undefined && value?.type === 'tool.arithmetic_value'
    && a(value, 'root') === 'true' && a(value, 'status') === 'found' && a(value, 'value') === row.expected
    && /^-?\d+$/u.test(numerator ?? '') && /^\d+$/u.test(denominator ?? '') && BigInt(denominator) > 0n
    && BigInt(numerator) === BigInt(row.expected) * BigInt(denominator));
  const exactResult = exactPlan && exactNative && scope && step && exactValue ? value : undefined;
  const obligation = inspectObligation({ ...row, format: row.format ? 'result-only' : undefined }, circuit,
    { a, values, delivered, exactResult, chat, renderReceipt });
  const ir = inspectIr(row, circuit, expression, goal, { a, values });
  const delivery = Boolean(exactResult && delivered.has(exactResult.id) && renderReceipt && reply === row.expected);
  const foundRoots = circuit.byType('tool.arithmetic_value').filter(wire => a(wire, 'root') === 'true' && a(wire, 'status') === 'found');
  const exposedValue = foundRoots.some(wire => delivered.has(wire.id) && reply === a(wire, 'value'));
  const quotedFormat = row.reason === 'mentioned-format';
  const zero = row.reason === 'division-zero';
  const abstention = Boolean(row.reason && !obligation.verifiedDelivery && (quotedFormat
    ? !obligation.scopes.some(scope => scope.exact)
    : !exposedValue && (zero || !goal)));
  return {
    id: row.id, paired: row.paired, format: row.format, reason: row.reason,
    reader: meta.nluStatus, status: meta.status, lexicalSpanCount: circuit.byType('turn.lexical_span').length, reply, originalPreserved, scope, exactPlan, exactNative, exactValue, delivery,
    exposedValue, abstention, operation: { expression: expression?.id, expressionText, clause: clause?.id,
      goal: goal?.id, step: step?.id, result: value?.id, plannedTree: plan, nativeTree: native },
    renderReceipt: renderReceipt?.id, obligation, ir,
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
  console.log(JSON.stringify({ goldDigest, parseDigest: snapshot?.parseDigest, results }, null, 2));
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
