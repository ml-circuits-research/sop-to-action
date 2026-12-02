import { attrFirst } from '../../src/core/sop.mjs';
import { deliversText, replyFindingIds } from '../../src/core/session-artifacts.mjs';

function deliveredTaskResult(turn) {
  if (!turn.meta.status) return null;
  if (turn.meta.status !== 'answered') return false;
  const circuit = turn.circuit;
  if (!circuit) return null;
  const findings = replyFindingIds(circuit).map((id) => circuit.get(id));
  return findings.some((wire) => wire?.type === 'solve.finding' && deliversText(turn.reply, attrFirst(wire, 'text')));
}

/** Copy the public typed stage audit; opaque patch bodies remain in the runtime trace. */
export function turnWireProof(turn) {
  const meta = turn?.meta;
  if (meta?.engine !== 'wire') return null;
  const stages = (meta.wireStages || []).map(({ name, inputSchema, outputSchema, ruleWorld, program, proof }) => ({
    name, inputSchema, outputSchema, ruleWorld, ...(program && { program }), ...proof,
  }));
  return {
    outcome: meta.status,
    deliveredTaskResult: deliveredTaskResult(turn),
    stages,
    selectedReply: selectedWireLineage(stages),
  };
}

function selectedWireLineage(stages) {
  const boundary = stages.findLastIndex((stage) => stage.selectedReply?.status === 'attributed');
  if (boundary < 0) return stages.findLast((stage) => stage.selectedReply?.status === 'unattributed')?.selectedReply
    ?? { status: 'missing' };
  const selected = stages[boundary].selectedReply;
  const inputs = new Set();
  const visited = new Set();
  const hops = [];
  const frontier = [{ index: boundary, item: selected }];
  while (frontier.length) {
    const { index, item } = frontier.pop();
    const key = `${index}/${item.wire}`;
    if (visited.has(key)) continue;
    visited.add(key);
    hops.push({ stage: stages[index].name, wire: item.wire, firings: item.firings, graphRules: item.graphRules });
    for (const id of item.origins) {
      const predecessor = stages.findLastIndex((stage, i) => i < index && stage.outputLineage?.[id]?.status === 'attributed');
      if (predecessor < 0) inputs.add(id);
      else frontier.push({ index: predecessor, item: stages[predecessor].outputLineage[id] });
    }
  }
  return { status: 'attributed', wire: selected.wire, inputs: [...inputs].sort(), hops };
}

const CHECKS = ['firedInputsReady', 'outputsAttributable', 'replayEqual'];
const COUNTS = ['waves', 'firings', 'written', 'observations', 'receipts', 'transfers'];
const SHAPES = new Set(['min words', 'longer than turn', 'min sentences', 'max sentences']);

function newStageSummary() {
  return {
    runs: 0,
    checks: Object.fromEntries(CHECKS.map((name) => [name, { passed: 0, measured: 0 }])),
    counts: Object.fromEntries(COUNTS.map((name) => [name, null])),
    status: {},
    stalled: null,
  };
}

function checkDimension(check) {
  if (Object.hasOwn(check, 'mode')) {
    return check.mode === 'excludes' ? 'negative' : SHAPES.has(check.mode) ? 'shape' : 'positive';
  }
  return check.name?.startsWith('exact_') ? 'positive' : 'shape';
}

function increment(bin, label) {
  if (label) bin[label] = (bin[label] ?? 0) + 1;
}

export function withWireChecks(transcript, checks) {
  const byTurn = new Map();
  for (const { turn, ok, mode } of checks) {
    if (!byTurn.has(turn)) byTurn.set(turn, []);
    byTurn.get(turn).push({ ok, mode: mode ?? null });
  }
  return transcript.map((turn) => turn.wireProof
    ? { ...turn, wireChecks: byTurn.get(turn.n) ?? [] }
    : turn);
}

export function summarizeWireProof(turns) {
  const measured = turns.filter((turn) => turn.wireProof);
  if (!measured.length) return null;
  const summary = { turns: turns.length, wireTurns: measured.length, outcomes: {}, stages: {},
    reply: { selected: 0, attributed: 0 }, taskDelivery: { passed: 0, measured: 0 }, checksByOutcome: {} };
  for (const turn of measured) {
    const { wireProof: { outcome, deliveredTaskResult, stages, selectedReply } } = turn;
    increment(summary.outcomes, outcome);
    if (typeof deliveredTaskResult === 'boolean') {
      summary.taskDelivery.passed += Number(deliveredTaskResult);
      summary.taskDelivery.measured += 1;
    }
    for (const check of turn.wireChecks ?? turn.checks ?? []) {
      const checks = summary.checksByOutcome[outcome || 'unknown'] ??= {};
      const bucket = checks[checkDimension(check)] ??= { passed: 0, measured: 0, unscored: 0 };
      if (typeof check.ok === 'boolean') {
        bucket.passed += Number(check.ok);
        bucket.measured += 1;
      } else {
        bucket.unscored += 1;
      }
    }
    if (selectedReply && selectedReply.status !== 'missing') {
      summary.reply.selected += 1;
      summary.reply.attributed += Number(selectedReply.status === 'attributed');
    }
    for (const stage of stages) {
      const stat = summary.stages[stage.name] ??= newStageSummary();
      stat.runs += 1;
      increment(stat.status, stage.status);
      if (typeof stage.diagnostics?.noProgress === 'boolean') {
        stat.stalled = (stat.stalled ?? 0) + Number(stage.diagnostics.noProgress);
      }
      for (const name of CHECKS) {
        if (typeof stage[name] !== 'boolean') continue;
        stat.checks[name].measured += 1;
        stat.checks[name].passed += Number(stage[name]);
      }
      for (const name of COUNTS) {
        if (typeof stage.counts?.[name] !== 'number') continue;
        if (['written', 'receipts', 'transfers'].includes(name) && !stage.counts.firings) continue;
        stat.counts[name] = (stat.counts[name] ?? 0) + stage.counts[name];
      }
    }
  }
  return summary;
}

export function wireProofLines(summary) {
  if (!summary) return [];
  const { turns, wireTurns, reply, outcomes, stages, taskDelivery, checksByOutcome } = summary;
  const ratio = ({ passed, measured }) => measured ? `${passed}/${measured}` : 'n/a';
  const bins = (obj) => Object.entries(obj).sort().map(([key, count]) => `${key} ${count}`).join(', ') || 'n/a';
  return ['', '### Wire execution evidence', '',
    `Wire turns ${wireTurns}/${turns}. Outcomes ${bins(outcomes)}. Selected replies ${reply.selected}/${wireTurns}. Attributed lineage ${reply.selected ? `${reply.attributed}/${reply.selected}` : 'n/a'}.`,
    `Task results delivered on ${ratio(taskDelivery)} measured wire turns. Delivery requires an answered route and a finding spoken in the reply. Unsupported fallback counts as a reply only.`,
    '',
    '| Stage | Runs | Inputs ready | Outputs attributed | Patch replay equal | Transfers | Receipts | Observations | Stalled | Stage status |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---|',
    ...Object.entries(stages).map(([stage, value]) => `| ${stage} | ${value.runs} | ${ratio(value.checks.firedInputsReady)} | ${ratio(value.checks.outputsAttributable)} | ${ratio(value.checks.replayEqual)} | ${value.counts.transfers ?? 'n/a'} | ${value.counts.receipts ?? 'n/a'} | ${value.counts.observations ?? 'n/a'} | ${value.stalled ?? 'n/a'} | ${bins(value.status)} |`),
    '',
    'The ratios show passing checks over measured checks. The value n/a indicates no applicable observations. Transfers count recorded non-control input→result links. These measures describe execution and provenance.',
    '', '### Answer checks by wire outcome', '',
    '| Outcome | Check type | Passed / measured | Unscored |',
    '|---|---|---:|---:|',
    ...Object.entries(checksByOutcome).sort().flatMap(([outcome, dimensions]) =>
      Object.entries(dimensions).sort().map(([dimension, bucket]) =>
        `| ${outcome} | ${dimension} | ${ratio(bucket)} | ${bucket.unscored} |`)),
    '', 'Positive checks look for requested answer content or evidence. Negative checks look for forbidden content. Shape checks measure formatting or length. A passing check on an unsupported turn does not establish task delivery.'];
}
