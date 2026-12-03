import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { inspectObligation } from '../answer-obligation-transfer/obligation.mjs';
import { binding, goldDigest, rows } from './panel.mjs';
import { binding as priorBinding, rows as priorRows, goldDigest as priorGoldDigest } from '../operator-ownership-transfer/panel.mjs';
import { inspectAuthority } from './authority.mjs';
import { typedRows } from './typed.mjs';

const args = process.argv.slice(2);
const timing = args.includes('--timing');
const typed = args.includes('--typed');
const includeNativeAnchors = args.includes('--snapshot-authority');
const prior = args.includes('--prior-operator');
if (typed && prior) throw new Error('The prior-operator arm uses the saved live reader.');
const runtime = resolve(args.find(arg => !['--timing', '--typed', '--prior-operator', '--snapshot-authority'].includes(arg)) ?? '.');
const load = file => import(pathToFileURL(resolve(runtime, 'src', file)).href);
const snapshotFile = prior ? '../operator-ownership-transfer/brainvss.json' : './brainvss.json';
const snapshot = typed ? undefined : loadSyntaxSnapshot(fileURLToPath(new URL(snapshotFile, import.meta.url)));
const priorActionRows = priorRows.map(row => {
  const [operation, left, right] = row.tree ?? [];
  const simple = left?.[0] === 'literal' && right?.[0] === 'literal';
  return {
    ...row,
    expected: simple ? {
      family: 'arithmetic', operation, arguments: { left: left[1], right: right[1] },
      result: { numerator: Number(row.expected), denominator: 1 },
    } : undefined,
    variation: row.format ? 'formatted' : undefined,
  };
});
const selected = typed ? typedRows : prior ? priorActionRows : rows;
const syntaxByPrompt = new Map(typedRows.map(row => [row.turns[0], row.syntax]));
const reader = typed ? {
  name: 'aligned-operator-fixture',
  parse(prompt) {
    const sop = syntaxByPrompt.get(prompt);
    if (!sop) throw new Error('Unknown typed prompt');
    return { sop, status: 'ok', candidateCount: 1 };
  },
  close() {},
} : replaySyntaxReader(snapshot, prior ? priorRows : rows, prior ? priorBinding : binding);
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
  const expected = row.expected;
  const all = type => circuit.byType(type);
  const ref = (wire, key) => circuit.get(a(wire, key));
  const unique = list => list.length === 1 ? list[0] : undefined;
  const equal = (left, right) => JSON.stringify(left) === JSON.stringify(right);
  const chat = unique(all('chat.reply').filter(wire => a(wire, 'text') === reply));
  const delivered = reachable(circuit, ref(chat, 'source'));
  const receipts = all('exec.receipt');
  const toolReceipts = receipts.filter(wire => a(wire, 'scope') === 'tool_execution');
  const receiptFor = (action, output) => toolReceipts.find(receipt =>
    a(receipt, 'activation') === action?.id && values(receipt, 'writes').includes(output?.id));
  const renderReceipt = receipts.find(wire => a(wire, 'scope') === 'realization' && values(wire, 'writes').includes(chat?.id));
  const arithmeticGoals = all('plan.arithmetic_goal');
  const textGoals = all('plan.text_goal');
  const input = unique(all('turn.input'));
  let goal;
  let step;
  let source;
  let value;
  let binding;
  let invocation;
  let exactRoles = false;
  let exactValue = false;
  let exactReply = false;
  let exactPayload;

  if (expected?.family === 'arithmetic') {
    goal = unique(arithmeticGoals);
    const root = ref(goal, 'root');
    source = ref(ref(goal, 'source'), 'source');
    step = unique(all('plan.arithmetic_step').filter(wire =>
      a(wire, 'goal') === goal?.id && a(wire, 'root') === root?.id));
    const mapping = unique(all('plan.arithmetic_mapping').filter(wire => a(wire, 'node') === root?.id));
    value = ref(mapping, 'value');
    invocation = ref(value, 'source');
    const { operation, arguments: { left, right }, result } = expected;
    const expectedTree = [operation, ['literal', left], ['literal', right]];
    const plan = planTree(circuit, root);
    const native = nativeTree(circuit, value, toolReceipts);
    binding = { plan, native };
    const normalizeSigned = tree => {
      if (!Array.isArray(tree) || tree[0] === 'literal') return tree;
      const [op, lhs, rhs] = tree;
      if (op === 'subtract' && equal(lhs, ['literal', '0']) && rhs?.[0] === 'literal') {
        return ['literal', '-' + rhs[1]];
      }
      return [op, normalizeSigned(lhs), normalizeSigned(rhs)];
    };
    const normalizeOperands = tree => tree?.[0] === operation
      ? [operation, normalizeSigned(tree[1]), normalizeSigned(tree[2])] : tree;
    exactRoles = equal(normalizeOperands(plan), expectedTree) && equal(normalizeOperands(native), expectedTree);
    const numerator = a(value, 'numerator') ?? '';
    const denominator = a(value, 'denominator') ?? '';
    exactValue = a(value, 'root') === 'true' && a(value, 'status') === 'found'
      && /^-?\d+$/u.test(numerator) && /^\d+$/u.test(denominator) && BigInt(denominator) > 0n
      && BigInt(numerator) * BigInt(result.denominator) === BigInt(result.numerator) * BigInt(denominator);
    exactReply = a(value, 'value') === reply && reply === String(result.numerator / result.denominator);
  } else if (expected?.family === 'text') {
    goal = unique(textGoals);
    source = ref(goal, 'syntax');
    step = unique(all('plan.text_step').filter(wire => a(wire, 'goal') === goal?.id));
    invocation = unique(all('tool.text_transform').filter(wire => a(wire, 'input') === step?.id));
    value = unique(all('tool.text_result').filter(wire => a(wire, 'step') === step?.id && receiptFor(invocation, wire)));
    const { operation, arguments: { source: body, needle }, result } = expected;
    const roleTriple = wire => ['mode', 'text', 'argument'].map(key => a(wire, key));
    const wanted = [operation, body, needle];
    binding = { goal: roleTriple(goal), step: roleTriple(step), invocation: roleTriple(ref(invocation, 'input')) };
    exactRoles = Boolean(invocation && a(goal, 'source') === input?.id && Object.values(binding).every(triple => equal(triple, wanted))
      && prompt.includes(body) && prompt.includes(needle));
    const literals = [...prompt.matchAll(/“([^”]*)”/gu)].map(match => ({
      text: match[1], start: match.index + 1, end: match.index + match[0].length - 1,
    }));
    const sourceOccurrence = literals.filter(entry => entry.text === body);
    const needleOccurrence = literals.filter(entry => entry.text === needle);
    exactPayload = sourceOccurrence.length === 1 && needleOccurrence.length === 1
      && sourceOccurrence[0].start !== needleOccurrence[0].start;
    exactRoles = exactRoles && exactPayload;
    exactValue = value?.type === 'tool.text_result' && a(value, 'status') === 'found' && a(value, 'value') === result.value;
    exactReply = reply === result.value;
  }

  const evidenceTypes = [
    'ground.application_role', 'ground.application_shape', 'tool.verify_action_layout',
    'tool.action_layout_result', 'ground.application_layout', 'ground.application_verified',
    'ground.application_value_proof', 'ground.application_operand', 'ground.application_authority',
  ];
  const applicationEvidence = Object.fromEntries(evidenceTypes.map(type => [type, all(type).length]));
  const authorities = inspectAuthority(row, circuit, goal, { a, values, includeNativeAnchors });
  const ownedAuthority = unique(authorities.filter(authority => authority.ownsGoal));
  if (ownedAuthority) source = circuit.get(ownedAuthority.clause);
  const original = parseSop(syntax);
  const signature = wire => JSON.stringify(Object.entries(wire.attrs).sort());
  const originalPreserved = original.length === circuit.wires.filter(wire => wire.type.startsWith('syntax.')).length
    && original.every(wire => {
      const retained = circuit.get(wire.id);
      return retained?.type === wire.type && signature(retained) === signature(wire);
    });
  const scope = Boolean(a(input, 'text') === prompt && originalPreserved && source?.type === 'syntax.clause'
    && original.some(wire => wire.id === source.id));
  const exactResult = scope && step && exactRoles && exactValue ? value : undefined;
  const formatted = row.variation === 'formatted';
  const obligation = inspectObligation({ ...row, format: formatted ? 'result-only' : undefined }, circuit,
    { a, values, delivered, exactResult, chat, renderReceipt,
      bindsArithmeticAuthority: (authority, scope) => ownedAuthority?.exact && authority?.id === ownedAuthority.id
        && ownedAuthority.clause === scope.clause && a(authority, 'turn') === scope.turn,
    });
  const resultExposed = Boolean(exactResult && delivered.has(exactResult.id) && renderReceipt && exactReply);
  const delivery = resultExposed && (!formatted || obligation.verifiedDelivery);
  const abstention = Boolean(!expected && !arithmeticGoals.length && !textGoals.length
    && !all('tool.arithmetic_value').some(wire => delivered.has(wire.id))
    && !all('tool.text_result').some(wire => delivered.has(wire.id)));
  return {
    id: row.id, paired: row.paired, variation: row.variation, family: expected?.family, reason: row.reason,
    status: meta.status,
    reader: meta.nluStatus, reply, originalPreserved, scope, exactPayload, exactRoles, exactValue, resultExposed, delivery, abstention,
    binding, applicationEvidence, authorities, exactSharedAuthority: Boolean(ownedAuthority?.exact && delivery), goal: goal?.id, source: source?.id, step: step?.id, invocation: invocation?.id, value: value?.id,
    receipt: receiptFor(invocation, value)?.id, renderReceipt: renderReceipt?.id, obligation,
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
  console.log(JSON.stringify({ goldDigest: prior ? priorGoldDigest : goldDigest, parseDigest: snapshot?.parseDigest, results }, null, 2));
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
