import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { binding, goldDigest, rows } from './panel.mjs';
import { exactPassage, inspect } from '../source-selector-transfer/oracle.mjs';

const runtime = resolve(process.argv[2] ?? '.');
const path = process.argv[3] ?? fileURLToPath(new URL('./candidate.brainvss.json', import.meta.url));
const snapshot = loadSyntaxSnapshot(path);
const reader = replaySyntaxReader(snapshot, rows, binding);
const load = file => import(pathToFileURL(resolve(runtime, 'src', file)).href);
const { createSynthesizer } = await load('index.mjs');
const { attrFirst, attrValues, parseSop } = await load('core/sop.mjs');

function evidence({ circuit, reply, meta, text, stages }) {
  function spans(wire, key) {
    return attrValues(wire, key).map(id => circuit.get(id)).map(span => {
      const start = Number(attrFirst(span, 'start'));
      const end = Number(attrFirst(span, 'end'));
      const recorded = attrFirst(span, 'text');
      return { start, end, text: recorded, literal: text.slice(start, end) === recorded };
    });
  }
  const nominalOperations = circuit.byType('sem.supplied_nominal_operation').map(operation => ({
    operation: attrFirst(circuit.get(attrFirst(operation, 'policy')), 'operation'),
    passage: attrFirst(operation, 'passage') ?? null,
    source: spans(operation, 'source_span'),
    recipient: spans(operation, 'recipient_span'),
    count: spans(operation, 'count_span'),
    quantity: attrFirst(operation, 'quantity') ?? null,
  }));
  const quantities = circuit.byType('sem.supplied_quantity').map(quantity => ({
    id: quantity.id,
    token: attrFirst(quantity, 'token'),
    unit: attrFirst(quantity, 'unit'),
    count: spans(quantity, 'count_span'),
    unitSpan: spans(quantity, 'unit_span'),
    descriptor: spans(quantity, 'descriptor_span'),
    edge: spans(quantity, 'edge_span'),
  }));
  const planStage = stages.find(stage => stage.name === 'syntax_to_plan');
  const diagnostics = parseSop(planStage?.diagnostics ?? '');
  const unresolved = diagnostics.filter(wire => wire.type === 'sem.request_residual').map(residual => {
    const node = circuit.get(attrFirst(residual, 'node'));
    return {
      coverage: attrFirst(residual, 'coverage'),
      type: node?.type,
      id: node?.id,
      head: attrFirst(node, 'head'),
      verb: attrFirst(node, 'verb'),
      predicate: attrFirst(node, 'predicate'),
    };
  });
  const transformation = /^tool\.(?:edit_scan|edit_apply|segment_extract|select_extract|join_extract|reshape)$/u;
  const toolReceipts = circuit.byType('exec.receipt')
    .filter(receipt => attrFirst(receipt, 'scope') === 'tool_execution')
    .map(receipt => circuit.get(attrFirst(receipt, 'activation'))?.type)
    .filter(type => transformation.test(type ?? ''));
  return { readerCandidates: meta.candidates, nominalOperations, quantities, unresolved, toolReceipts, ...(toolReceipts.length && { reply }) };
}
const app = await createSynthesizer({ nluReader: reader, storage: 'memory' });
const results = [];
try {
  for (const row of rows) {
    const turn = await app.createSession().turn(row.turns[0], { captureStages: true, captureOutputTypes: true });
    const stages = turn.stages.map(({ name, outputCount, outputTypes }) => ({ name, outputCount, outputTypes }));
    const verdict = inspect(row, turn);
    if (row.mode === 'bullets' && verdict.complete !== null) {
      const passage = exactPassage(row, turn.circuit);
      const counts = turn.circuit.byType('plan.reshape_goal')
        .filter(goal => attrFirst(goal, 'source') === passage?.id)
        .map(goal => Number(attrFirst(goal, 'count')));
      const exact = counts.length === 1 && counts[0] === row.units.length;
      verdict.budget = { expected: row.units.length, exact, observed: counts };
      verdict.complete &&= exact;
    }
    results.push({ ...verdict, ...evidence(turn), stages });
  }
  reader.finish();
} finally {
  await app.close();
}

const counts = {};
for (const row of results) {
  const bucket = counts[row.mode] ??= {
    turns: 0, readerUnscored: 0, source: 0, semantic: 0, goal: 0, tool: 0, publicEffect: 0, complete: 0,
  };
  bucket.turns++;
  bucket.readerUnscored += Number(row.complete === null);
  if (row.control) {
    bucket.complete += Number(row.complete === true);
  } else {
    let reached = true;
    for (const key of ['source', 'semantic', 'goal', 'tool', 'publicEffect', 'complete']) {
      reached &&= row[key] === true;
      bucket[key] += Number(reached);
    }
  }
}
const emptyStages = {};
for (const { stages } of results) {
  for (const { name, outputCount } of stages) {
    const counts = emptyStages[name] ??= { observed: 0, empty: 0 };
    if (Number.isSafeInteger(outputCount)) {
      counts.observed++;
      counts.empty += Number(outputCount === 0);
    }
  }
}
console.log(JSON.stringify({ goldDigest, parseDigest: snapshot.parseDigest, counts, emptyStages, results }, null, 2));
