import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { attrFirst, parseSop } from '../../../src/core/sop.mjs';
import { createSynthesizer } from '../../../src/runtime/program.mjs';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { seed, select } from '../information-transfer/select.mjs';
import { compileLegalityCheck } from './run.mjs';

const { values } = parseArgs({ options: { pack: { type: 'string' } } });
const pack = values.pack ? resolve(values.pack) : fileURLToPath(new URL('../../../knowledge/data/browser.sqlite', import.meta.url));
if (!existsSync(pack)) throw new Error('Install the SQLite browser pack or pass --pack');
const snapshot = loadSyntaxSnapshot(new URL('../information-transfer/brainvss.json', import.meta.url));
const { rows, manifestDigest } = select();
const reader = replaySyntaxReader(snapshot, rows, {
  pool: 'wildchat-1m', manifestDigest, percent: 100, sampleSeed: seed, nlu: 'brainvss',
});
const lookupKinds = new Set(['tool.lookup', 'tool.graph_lookup']);
const lookupOperations = new Set(['lookup', 'graph_lookup']);
const check = compileLegalityCheck();

function inspect(turn, id, family) {
  const lowered = turn.stages.find(({ name }) => name === 'plan_to_tool');
  const source = parseSop(lowered?.input ?? '');
  const targets = parseSop(lowered?.output ?? '');
  const lookupTargets = targets.filter(wire => lookupKinds.has(wire.type));
  const steps = source.filter(wire => wire.type === 'plan.step' && lookupOperations.has(attrFirst(wire, 'operation')));
  const stepIds = new Set(steps.map(({ id }) => id));
  const results = turn.circuit.byType('tool.result');
  const probes = lookupTargets.map(invocation => {
    const step = attrFirst(invocation, 'input');
    return { step, status: attrFirst(results.find(result => attrFirst(result, 'step') === step), 'status') ?? 'unobserved' };
  });
  const choices = source.filter(wire => wire.type === 'plan.label_choice'
    && [attrFirst(wire, 'exact'), attrFirst(wire, 'fallback')].some(step => stepIds.has(step)));
  const pairs = choices.map(choice => {
    const alternative = turn.circuit.get(attrFirst(choice, 'alternative'));
    return {
      kind: alternative?.type ?? null,
      article: attrFirst(alternative, 'article') ?? null,
      exact: probes.find(probe => probe.step === attrFirst(choice, 'exact'))?.status ?? 'unobserved',
      fallback: probes.find(probe => probe.step === attrFirst(choice, 'fallback'))?.status ?? 'unobserved',
    };
  });

  const lookupObserved = steps.length > 0 || lookupTargets.length > 0;
  const raw = lookupObserved ? check(source, targets) : null;
  const outOfScope = targets.some(wire => !lookupKinds.has(wire.type)) ? 'other_activation'
    : choices.length ? 'dual_label_alternative' : null;
  const verdict = outOfScope ? 'out_of_scope' : !lookupObserved ? 'unobserved'
    : raw.legality ? 'verified' : 'rejected';
  return {
    id, family, verdict, outOfScope,
    production: turn.meta.status,
    reader: turn.meta.nluStatus,
    lookupSteps: steps.length,
    targetKinds: targets.map(wire => wire.type),
    probes,
    pairs,
    fixedCheck: raw && {
      accepted: raw.legality, schemaAccepted: raw.baseline, violations: raw.ruleViolations.map(wire => wire.kind),
    },
  };
}

const app = await createSynthesizer({ nluReader: reader, sqlitePath: pack });
const outcomes = [];
try {
  for (const { id, family, turns: [prompt] } of rows) {
    const turn = await app.createSession().turn(prompt, { captureStages: true });
    outcomes.push(inspect(turn, id, family));
  }
  reader.finish();
} finally {
  await app.close();
}
const checked = outcomes.filter(row => row.fixedCheck !== null);
const probes = outcomes.flatMap(row => row.probes);
const pairs = outcomes.flatMap(row => row.pairs);
const counts = (keys, items, selectKey) => Object.fromEntries(keys.map(key => [
  key, items.filter(item => selectKey(item) === key).length,
]));
console.log(JSON.stringify({
  snapshot: snapshot.parseDigest, pack, turns: outcomes.length,
  verdicts: counts(['verified', 'rejected', 'out_of_scope', 'unobserved'], outcomes, row => row.verdict),
  outOfScope: counts(['dual_label_alternative', 'other_activation'], outcomes, row => row.outOfScope),
  fixedCheck: {
    turns: checked.length,
    schemaAccepted: checked.filter(row => row.fixedCheck.schemaAccepted).length,
    accepted: checked.filter(row => row.fixedCheck.accepted).length,
    rejected: checked.filter(row => !row.fixedCheck.accepted).length,
  },
  verifiedProduction: counts(['found', 'missing', 'ambiguous', 'unavailable'],
    outcomes.filter(row => row.verdict === 'verified'), row => row.production),
  lookupTurnCount: outcomes.filter(row => row.probes.length > 0).length,
  lookupProbes: { total: probes.length, ...counts(['found', 'missing', 'ambiguous', 'unavailable', 'unobserved'], probes, row => row.status) },
  dualLabelPairs: pairs,
  rows: outcomes,
}, null, 2));
