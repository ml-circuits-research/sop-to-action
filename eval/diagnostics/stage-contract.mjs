#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createSynthesizer } from '../../src/index.mjs';
import { attrFirst, attrValues } from '../../src/core/sop.mjs';
import { createRewriterRegistry } from '../../src/rewriters/index.mjs';
import { loadOpCapabilities, matchOpsByTags } from '../../src/rewriters/planner.mjs';

const SEED = 101;
const REQUIRES = ['extract_text', 'transform_text'];
const CASES = [
  {
    id: 'present',
    payload: 'The workshop starts on May 14, 2027.',
    evidence: ['The workshop starts on May 14, 2027.'],
  },
  {
    id: 'absent',
    payload: 'The workshop starts after lunch.',
    evidence: [],
  },
];

const registry = createRewriterRegistry();
const providers = new Set(matchOpsByTags(REQUIRES, loadOpCapabilities().ops)
  .map((op) => op.name)
  .filter((name) => typeof registry[name] === 'function'));

function inspect(spec, turn) {
  const { circuit, reply } = turn;
  const intent = circuit.byType('turn.intent').find((wire) =>
    attrFirst(wire, 'kind') === 'extract' && attrFirst(wire, 'arg.extract') === 'dates');
  const goal = circuit.byType('plan.goal').find((wire) =>
    attrFirst(wire, 'kind') === 'transform_text' && attrFirst(wire, 'artifact') === 'verbatim_artifact'
    && attrValues(wire, 'intents').includes(intent?.id));
  const goalSteps = attrValues(goal, 'steps').map((id) => circuit.get(id));
  const providerStep = goalSteps.find((wire) =>
    providers.has(attrFirst(wire, 'cap')) && attrFirst(wire, 'serves_intent') === intent?.id);
  const findings = circuit.byType('solve.finding').filter((wire) => attrFirst(wire, 'kind') === 'extracted_item');
  const found = findings.map((wire) => attrFirst(wire, 'text'));
  const correctFindings = found.length === spec.evidence.length
    && found.every((text, index) => text === spec.evidence[index] && attrFirst(findings[index], 'attr') === 'dates');
  const correctReply = spec.evidence.length
    ? reply === spec.evidence.join('\n')
    : /\b(?:no (?:explicit )?dates?|(?:could(?: not|n't)|did(?: not|n't)) find (?:any )?dates?)\b/i.test(reply);

  const boundaries = [
    ['interpretation', Boolean(intent)],
    ['goal', Boolean(goal)],
    ['capability lowering', Boolean(providerStep)],
    ['tool result', attrFirst(providerStep, 'status') === 'done' && correctFindings],
    ['reply', correctReply],
  ];
  const firstMismatch = boundaries.find(([, passed]) => !passed)?.[0] ?? null;
  return {
    id: spec.id,
    input: 'Extract the dates: ' + spec.payload,
    referenceEvidence: spec.evidence,
    expectedReply: spec.evidence.length ? spec.evidence.join('\n') : 'Say the supplied text contains no dates.',
    boundaries: Object.fromEntries(boundaries.map(([stage, passed]) => [stage, passed ? 'pass' : 'mismatch'])),
    firstMismatch,
    observed: {
      intents: circuit.toSop((wire) => wire.type === 'turn.intent'),
      goalAndSteps: circuit.toSop((wire) => wire.type === 'plan.goal' || wire.type === 'plan.step'),
      findings: circuit.toSop((wire) => wire.type === 'solve.finding'),
      toolTrace: circuit.trace.flatMap((wave) => wave.ops ?? []).map(({ op, summary }) => ({ op, summary })),
      reply,
    },
  };
}

const { values: opts } = parseArgs({ options: { strict: { type: 'boolean' } } });
const synth = await createSynthesizer({ strategy: 'decision-table', storage: 'memory', seed: SEED, nluReader: {} });
const observations = [];
try {
  for (const spec of CASES) {
    const syntaxSopOverride = readFileSync(new URL(`cases/extract-dates.${spec.id}.sop`, import.meta.url), 'utf8');
    const turn = await synth.createSession().turn('Extract the dates: ' + spec.payload, { syntaxSopOverride, turnSeed: SEED });
    observations.push(inspect(spec, turn));
  }
} finally {
  await synth.close();
}
console.log(JSON.stringify({ strategy: 'decision-table', seed: SEED, observations }, null, 2));
if (opts.strict && observations.some(({ firstMismatch }) => firstMismatch !== null)) process.exitCode = 1;
