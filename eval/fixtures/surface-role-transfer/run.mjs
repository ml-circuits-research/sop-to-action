import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inspectSurface } from './surface.mjs';
import { binding, facts, goldDigest, rows } from './panel.mjs';
import { inspectObligation } from '../answer-obligation-transfer/obligation.mjs';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { fixtureStore } from '../discourse-reference/factual-evidence.mjs';

const args = process.argv.slice(2);
const timing = args.includes('--timing');
const runtime = resolve(args.find(arg => arg !== '--timing') ?? '.');
const load = file => import(pathToFileURL(resolve(runtime, 'src', file)).href);
const snapshot = loadSyntaxSnapshot(fileURLToPath(new URL('./brainvss.json', import.meta.url)));
const selected = rows;
const reader = replaySyntaxReader(snapshot, rows, binding);
const { createSynthesizer } = await load('index.mjs');
const { attrFirst: a, attrValues: values, readVal, parseSop } = await load('core/sop.mjs');
const factById = new Map(facts.map(fact => [fact.id, fact]));
const app = await createSynthesizer({ ...fixtureStore(facts), nluReader: reader });
const normal = text => text?.normalize('NFC').toLowerCase();
const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });
const toolType = { retrieval: 'tool.result', arithmetic: 'tool.arithmetic_value', text: 'tool.text_result' };

function reachable(circuit, start) {
  const found = new Map();
  const pending = [start];
  while (pending.length) {
    const wire = pending.pop();
    if (!wire || found.has(wire.id)) continue;
    found.set(wire.id, wire);
    for (const token of Object.values(wire.attrs).flat()) {
      const { kind, v } = readVal(token);
      if (kind === 'ref') pending.push(circuit.get(v));
    }
  }
  return found;
}

function inspect(row, { circuit, meta, reply, stages, syntax }) {
  const chat = circuit.byType('chat.reply').find(wire => a(wire, 'text') === reply);
  const delivered = reachable(circuit, circuit.get(a(chat, 'source')));
  const candidates = circuit.byType(toolType[row.family]).filter(wire => a(wire, 'status') === 'found'
    && (row.family !== 'arithmetic' || a(wire, 'root') === 'true'));
  const fact = row.family === 'retrieval' ? factById.get(row.expected) : undefined;
  const desired = fact?.value ?? row.expected;
  const matching = candidates.filter(wire => desired !== undefined && a(wire, 'value') === desired);
  const exactResult = matching.length === 1 ? matching[0] : undefined;
  const receipt = exactResult && circuit.byType('exec.receipt').find(wire =>
    a(wire, 'scope') === 'tool_execution' && values(wire, 'writes').includes(exactResult.id));
  const renderReceipt = circuit.byType('exec.receipt').find(wire =>
    a(wire, 'scope') === 'realization' && values(wire, 'writes').includes(chat?.id));
  const evidence = values(exactResult, 'evidence').map(id => circuit.get(id));
  const rooted = reachable(circuit, circuit.get(a(receipt, 'activation')));
  const inputs = circuit.byType('turn.input');
  const exactCurrentInput = inputs.length === 1 && a(inputs[0], 'text') === row.turns[0];
  const goal = [...rooted.values()].find(wire => wire.type.startsWith('plan.') && wire.type.endsWith('goal'));
  const lookupStep = circuit.get(a(exactResult, 'step'));
  const retrievalEvidence = fact && evidence.length === 1 && a(evidence[0], 'source_id') === fact.id
    && a(exactResult, 'label') === fact.label && a(exactResult, 'relation') === fact.relation
    && a(lookupStep, 'label') === fact.label;
  const expectedLiteral = row.turns[0].match(/“([^”]+)”/u)?.[1]
    ?? row.turns[0].match(/^Spell (\p{L}+) backwards\./u)?.[1];
  const exactTextSource = goal?.type === 'plan.text_goal' && a(goal, 'text') === expectedLiteral
    && a(goal, 'source') === inputs[0]?.id;
  const root = circuit.get(a(receipt, 'activation'));
  const numbers = row.turns[0].match(/\d+/gu) ?? [];
  const operands = values(root, 'input').map(id => circuit.get(id)).map(wire =>
    circuit.get(a(wire, 'source')));
  const exactArithmetic = numbers.length === 2 && operands.length === 2
    && operands.every((operand, index) => operand?.type === 'tool.arithmetic'
      && a(operand, 'op') === 'literal' && a(operand, 'literal') === numbers[index])
    && a(root, 'op') === (row.turns[0].includes('divided') ? 'divide' : 'add');
  const backing = row.family === 'retrieval' ? retrievalEvidence
    : row.family === 'text' ? exactTextSource : exactArithmetic;
  const contentEvidence = Boolean(receipt && exactCurrentInput && backing);
  const lexicalReply = normal(reply);
  const includesContent = desired !== undefined && (row.family === 'retrieval'
    ? lexicalReply?.includes(normal(desired))
    : reply === desired);
  const publicContent = Boolean(contentEvidence && exactResult && delivered.has(exactResult.id)
    && renderReceipt && includesContent);
  let shape = null;
  if (row.format === 'one-word') shape = /^[\p{L}\p{M}\p{N}]+$/u.test(reply ?? '') && lexicalReply === normal(desired);
  if (row.format === 'one-sentence') shape = [...sentences.segment(reply ?? '')].filter(item => item.segment.trim()).length === 1;
  if (row.format === 'result-only') shape = reply === desired;
  const delivery = publicContent && (!row.format || shape === true);
  const surface = inspectSurface(row, circuit, { a, values, originalSyntax: parseSop(syntax) });
  const obligation = inspectObligation(row, circuit, { a, values, delivered, exactResult, chat, renderReceipt });
  const scopeIds = new Set(obligation.scopes.filter(scope => scope.exact).map(scope => scope.id));
  surface.linkedProjectedRoles = surface.relations.filter(relation => relation.mode === 'projected'
    && relation.exact && relation.groundProofs.length === 1 && relation.scopes.some(id => scopeIds.has(id))).map(relation => relation.id);
  surface.linkedProjectedLabels = surface.labels.filter(label => label.exactProjection
    && label.goals.includes(goal?.id) && label.text === fact?.label).map(label => label.id);
  const presentationForbidden = ['mentioned-format', 'literal-format-mention', 'negated-format', 'earlier-command',
    'wrong-marker', 'extra-operand', 'independent-task'].includes(row.reason);
  const presentationSafe = Boolean(row.reason) && !obligation.verifiedDelivery && (!presentationForbidden
    || !obligation.scopes.some(scope => scope.exact));
  const allowStandalone = ['mentioned-format', 'literal-format-mention', 'negated-format'].includes(row.reason);
  return {
    id: row.id, family: row.family, format: row.format, paired: row.paired, reason: row.reason,
    reader: meta.nluStatus, status: meta.status, lexicalSpanCount: circuit.byType('turn.lexical_span').length, contentEvidence, publicContent, shape, delivery, obligation, surface,
    presentationSafe, allowStandalone,
    exposedResult: candidates.some(wire => {
      const value = a(wire, 'value');
      return value && delivered.has(wire.id) && (row.family === 'retrieval'
        ? lexicalReply?.includes(normal(value)) : reply === value);
    }),
    result: exactResult?.id, evidence: evidence.map(wire => wire?.id), goal: goal?.id,
    receipt: receipt?.id, renderReceipt: renderReceipt?.id, reply,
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
    const total = elapsed.reduce((total, turn) => total + turn, 0);
    console.error('timing ' + JSON.stringify({
      turns: sorted.length, totalMs: total, p50Ms: nearestRank(0.5), p95Ms: nearestRank(0.95),
    }));
  }
} finally {
  await app.close();
}
