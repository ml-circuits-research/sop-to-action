#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Circuit } from '../../src/core/circuit.mjs';
import { SchemaValidator } from '../../src/core/schema-validator.mjs';
import { attrFirst, attrValues, formatSop, parseSop, readVal, writeVal } from '../../src/core/sop.mjs';
import { createSynthesizer } from '../../src/index.mjs';
import { compileWireTurn } from '../../src/strategies/wire.mjs';
import { induceGraphRules } from '../../tools/induce-graph-rules.mjs';
import { scorePlanningTurn } from './planning-acceptance.mjs';

const SYNTAX = 'syntax_to_request';
const PLAN = 'request_to_plan';
const fixtureSchema = new SchemaValidator([
  new URL('./cases/learned-boundaries.schema.sop', import.meta.url),
  new URL('../../tools/rule-induction.schema.sop', import.meta.url),
  new URL('../../schemas/w.s2a.wire.schema.sop', import.meta.url),
]);
const profileEvidence = (spec) => spec.profile_key && {
  wireState: { [spec.profile_key]: { value: spec.profile_value, sourceTurn: 1 } },
  turnCount: 1,
};

function readFixture(name) {
  const wires = parseSop(readFileSync(new URL(`./cases/learned-${name}.sop`, import.meta.url), 'utf8'));
  const check = fixtureSchema.validate(wires, { strictUnknownTypes: true });
  if (!check.ok) throw new Error(`Invalid experiment fixture ${name}: ${JSON.stringify(check.violations)}`);
  const typed = (type) => wires.filter((wire) => wire.type === type);
  const boundary = typed('experiment.boundary');
  const target = typed('experiment.target');
  if (boundary.length !== 1 || target.length !== 1) throw new Error(`Expected one boundary and target in ${name}`);
  const fields = (wire) => Object.fromEntries(Object.keys(wire.attrs).map((key) => [key, attrFirst(wire, key)]));
  const output = typed('induction.output')[0];
  return {
    stage: attrFirst(boundary[0], 'stage'),
    profileRole: attrFirst(boundary[0], 'profile_role'),
    services: formatSop(typed('wire.service')),
    rule: attrFirst(typed('induction.task')[0], 'rule'),
    signatures: wires.filter(({ type }) => type.startsWith('induction.')),
    inputs: typed('induction.input'),
    output,
    target: fields(target[0]),
    specs: typed('experiment.case').map((wire) => ({ id: wire.id, ...fields(wire) })),
    combined: typed('experiment.control').map(fields)[0],
  };
}

function snapshot(turn, stage) {
  const frame = turn.stages.find((entry) => entry.stage.startsWith(`${stage} input`));
  if (!frame) throw new Error(`No published input at ${stage}`);
  return Circuit.fromSop(frame.sop);
}

function packObservations(fixture, observations) {
  const typeOf = (signature) => attrFirst(signature, 'type');
  const roleOf = (signature) => attrFirst(signature, 'role');
  const signatures = [...fixture.inputs, fixture.output];
  const samples = observations.flatMap(({ spec, baseline }) => {
    const circuit = snapshot(baseline, fixture.stage);
    const reads = attrValues(circuit.get(`stage.${fixture.stage}.entry`), 'input');
    const rename = (id) => `${spec.id}.${id}`;
    const input = reads.map((id) => circuit.get(id)).filter((wire) => fixture.inputs.some((sig) => typeOf(sig) === wire.type));
    const facts = input.map((wire) => ({
      ...wire, id: rename(wire.id), attrs: Object.fromEntries(Object.entries(wire.attrs).map(([field, tokens]) => [
        field, tokens.map((raw) => {
          const value = readVal(raw);
          return value.kind === 'ref' ? writeVal(rename(value.v), 'ref') : raw;
        }),
      ])),
    }));
    const positive = spec.label === 'positive';
    const roles = new Map();
    if (positive) {
      for (const signature of fixture.inputs) {
        const role = roleOf(signature);
        const matches = facts.filter((wire) => wire.type === typeOf(signature)
          && (role !== fixture.profileRole || attrFirst(wire, 'key') === spec.profile_key));
        if (matches.length !== 1) throw new Error(`Expected one observed ${role} in ${spec.id}`);
        roles.set(role, matches[0].id);
      }
      const attr = Object.fromEntries(attrValues(fixture.output, 'field').map((field) => {
        const role = fixture.target[`${field}_role`];
        return [field, role ? [writeVal(roles.get(role), 'ref')] : [writeVal(fixture.target[field], 'atom')]];
      }));
      const target = { id: `${spec.id}.expected`, type: typeOf(fixture.output), attrs: attr };
      facts.push(target);
      roles.set(roleOf(fixture.output), target.id);
    }
    const example = {
      id: `example.${spec.id}`, type: 'induction.example', attrs: {
        split: [spec.split], label: [spec.label],
        input: input.map(({ id }) => writeVal(rename(id), 'ref')),
        ...(positive && { output: [writeVal(roles.get(roleOf(fixture.output)), 'ref')] }),
      },
    };
    const bindings = positive && spec.split === 'train' ? signatures.map((signature) => {
      const role = roleOf(signature);
      return { id: `binding.${spec.id}.${role}`, type: 'induction.binding', attrs: {
        example: [writeVal(example.id, 'ref')], role: [role], wire: [writeVal(roles.get(role), 'ref')],
      } };
    }) : [];
    return [...facts, example, ...bindings];
  });
  return formatSop([...fixture.signatures, ...samples]);
}

function stageEvidence(turn, name) {
  return turn.meta.wireStages.find((stage) => stage.name === name);
}

function outputOfRule(turn, stage, rule, type) {
  const trace = stageEvidence(turn, stage);
  return trace.waves.flatMap(({ firings }) => firings).flatMap((firing) =>
    (firing.evidence ?? []).filter((step) => step.rule === rule).flatMap((step) =>
      step.produced.filter((wire) => wire.type === type
        && trace.proof.outputLineage[wire.id]?.status === 'attributed'
        && attrValues(firing.receipt, 'writes').includes(wire.id))
        .map((wire) => ({
          wire: wire.id, witnesses: step.witnesses,
          downstreamRules: firing.evidence.filter((later) => later.witnesses.includes(wire.id)).map(({ rule }) => rule),
        }))));
}

function score(spec, turn, learned) {
  const plan = turn.circuit.byType('wire.provider_resolution');
  const selected = plan.find((wire) => attrFirst(wire, 'status') === 'selected');
  const service = selected && turn.circuit.get(attrFirst(selected, 'service'));
  const request = turn.circuit.byType('wire.request').find((wire) => attrFirst(wire, 'action') === spec.action);
  const write = learned.flatMap(({ stage, rule, type }) => outputOfRule(turn, stage, rule, type));
  let firstFailure = spec.action && !request ? SYNTAX : null;
  if (!firstFailure && spec.status === 'answered' && (!selected || (spec.format && attrFirst(service, 'arg.format') !== spec.format))) {
    firstFailure = PLAN;
  }
  const boundary = spec.prompt.indexOf(': ');
  const artifact = spec.status === 'answered' ? scorePlanningTurn({
    expected: spec.expected,
    request: spec.prompt.slice(0, boundary),
    payload: spec.prompt.slice(boundary + 2),
    steps: [spec.action === 'outline'
      ? { tag: 'outline_text', argument: ['arg.format', spec.format] }
      : { tag: 'proofread_text' }],
  }, turn).classification : null;
  if (!firstFailure && (turn.meta.status !== spec.status || (artifact && artifact !== 'pass')
    || (!artifact && turn.circuit.byType('wire.transform').length > 0))) {
    firstFailure = 'result_to_reply';
  }
  return {
    status: turn.meta.status, reply: turn.reply, firstFailure, artifact, writes: write,
    selectedService: service?.id ?? null, jobs: turn.circuit.byType('wire.job').length,
  };
}

async function observation(synth, spec) {
  return synth.createSession({ initialSession: profileEvidence(spec) || null }).turn(spec.prompt, { captureStages: true });
}

function checkedRule(fixture, induction) {
  const [candidate] = induction.alternatives;
  if (induction.status !== 'unique' || candidate.heldout.some(({ ok }) => !ok)) {
    throw new Error(`Rejected ${fixture.stage} induction: ${induction.status} (${induction.trainingFits} training fits)`);
  }
  return candidate.sop;
}

async function runBoundary(fixture) {
  const options = { nluStrategy: 'hmm-rules', wireServicesSop: fixture.services };
  const baselineSynth = await createSynthesizer(options);
  let candidateSynth;
  try {
    const observations = [];
    for (const spec of fixture.specs) observations.push({ spec, baseline: await observation(baselineSynth, spec) });
    const induction = induceGraphRules(packObservations(fixture, observations));
    const sop = checkedRule(fixture, induction);
    const overlay = { [fixture.stage]: sop };
    candidateSynth = await createSynthesizer({ ...options, wireStageRulesSop: overlay });
    const replayProgram = compileWireTurn(overlay, { schemaValidator: candidateSynth.schemaValidator });
    const learned = { stage: fixture.stage, rule: fixture.rule, type: attrFirst(fixture.output, 'type') };
    const cases = [];
    for (const { spec, baseline } of observations) {
      const candidate = await observation(candidateSynth, spec);
      const replay = replayProgram(snapshot(baseline, fixture.stage), { fromStage: fixture.stage, schemaValidator: candidateSynth.schemaValidator });
      const baseProgram = stageEvidence(baseline, fixture.stage).program;
      const liveProgram = stageEvidence(candidate, fixture.stage).program;
      const result = {
        id: spec.id, split: spec.split, label: spec.label, prompt: spec.prompt,
        baseline: score(spec, baseline, [learned]),
        candidate: score(spec, candidate, [learned]),
        frozenReplayEqual: replay.status === candidate.meta.status
          && attrFirst(replay.circuit.get('reply1'), 'text') === candidate.reply
          && replay.stages[0].program.fingerprint === liveProgram.fingerprint
          && attrValues(replay.circuit.byType('wire.job')[0], 'service').join('') ===
            attrValues(candidate.circuit.byType('wire.job')[0], 'service').join(''),
        programChanged: baseProgram.fingerprint !== liveProgram.fingerprint
          && liveProgram.ruleWorlds.some(({ path }) => path === `overlay:${fixture.stage}`),
        schemaValid: candidateSynth.validateCircuit(candidate.circuit).ok,
      };
      cases.push(result);
    }
    return {
      stage: fixture.stage, learned, sop, samples: induction.samples,
      candidatesEvaluated: induction.candidatesEvaluated, trainingFits: induction.trainingFits, cases,
      heldout: cases.filter((testCase) => testCase.split === 'heldout').reduce((counts, testCase) => ({
        total: counts.total + 1,
        baselinePass: counts.baselinePass + Number(testCase.baseline.firstFailure === null),
        candidatePass: counts.candidatePass + Number(testCase.candidate.firstFailure === null),
      }), { total: 0, baselinePass: 0, candidatePass: 0 }),
    };
  } finally {
    await baselineSynth.close();
    await candidateSynth?.close();
  }
}

export async function runLearnedBoundaries() {
  const syntax = await runBoundary(readFixture('syntax'));
  const planFixture = readFixture('plan');
  const plan = await runBoundary(planFixture);
  const combined = [];
  for (const [label, wireStageRulesSop] of [
    ['baseline', {}], ['syntax-only', { [syntax.stage]: syntax.sop }],
    ['plan-only', { [plan.stage]: plan.sop }], ['both', { [syntax.stage]: syntax.sop, [plan.stage]: plan.sop }],
  ]) {
    const synth = await createSynthesizer({ nluStrategy: 'hmm-rules', wireServicesSop: planFixture.services, wireStageRulesSop });
    try {
      const turn = await observation(synth, planFixture.combined);
      combined.push({ label, ...score(planFixture.combined, turn, [syntax.learned, plan.learned]) });
    } finally {
      await synth.close();
    }
  }
  return { syntax, plan, combined };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const report = await runLearnedBoundaries();
  console.log(JSON.stringify(report, null, 2));
  if ([report.syntax, report.plan].some(({ cases }) => cases.some(({ label, candidate, frozenReplayEqual, programChanged, schemaValid }) =>
    candidate.firstFailure !== null || candidate.writes.length !== Number(label === 'positive')
      || !frozenReplayEqual || !programChanged || !schemaValid))
      || report.combined.find(({ label }) => label === 'both').firstFailure !== null) {
    process.exitCode = 1;
  }
}
