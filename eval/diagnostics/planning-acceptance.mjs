#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createSynthesizer } from '../../src/index.mjs';
import { NLU_STRATEGIES } from '../../src/nlu/reader.mjs';
import { attrFirst, attrValues } from '../../src/core/sop.mjs';

const dateNote = 'Booking opens on February 8, 2031. The hall is upstairs. Tickets close on March 12, 2031.';
const dateDigest = '1. Booking opens on February 8, 2031.\n2. Tickets close on March 12, 2031.';
const numberOutline = { tag: 'outline_text', argument: ['arg.format', 'numbered'] };
const dateSteps = [
  { tag: 'extract_text', argument: ['arg.extract', 'dates'] },
  numberOutline,
];

// These answers are written from the payloads and instructions. No parser,
// provider output, or previously recorded transcript supplies expected text.
export const cases = [
  {
    id: 'ordered-copyedit-outline',
    request: 'Proofread this, then outline it',
    payload: "i can't carry the lantern. we waited by the door.",
    expected: "1. I can't carry the lantern.\n2. We waited by the door.",
    steps: [{ tag: 'proofread_text' }, numberOutline],
  },
  {
    id: 'ordered-date-extraction-outline',
    request: 'Extract the dates, then outline it',
    payload: dateNote,
    expected: dateDigest,
    steps: dateSteps,
  },
  {
    id: 'goal-numbered-digest',
    request: 'Give me a numbered digest of this note',
    payload: 'Intake moved to Room C. The print desk has spare paper.',
    expected: '1. Intake moved to Room C.\n2. The print desk has spare paper.',
    steps: [{ tag: 'summarize_text' }, numberOutline],
    desiredResult: true,
  },
  {
    id: 'goal-numbered-date-digest',
    desiredResult: true,
    request: 'I need a numbered digest of this note, with only the entries that mention dates',
    payload: dateNote,
    expected: dateDigest,
    steps: dateSteps,
  },
];

function writes(firing) {
  return [...(firing.patch?.add ?? []), ...(firing.patch?.rewrite ?? [])];
}

function sameRefs(actual, expected) {
  return actual.length === expected.length && actual.every((id, index) => id === expected[index]);
}

function sameWire(left, right) {
  if (!left || !right || left.id !== right.id || left.type !== right.type) return false;
  const keys = Object.keys(left.attrs);
  return keys.length === Object.keys(right.attrs).length
    && keys.every((key) => sameRefs(left.attrs[key], right.attrs[key] ?? []));
}

function traceFor(stages) {
  return stages.flatMap((stage, stageIndex) =>
    stage.waves.flatMap((wave, waveIndex) => wave.firings.map((firing) => ({
      stage, stageIndex, waveIndex, firing, writer: `${waveIndex + 1}/${firing.id}`,
    }))));
}

function writesWithReceipt(event, wire) {
  const { stage, firing, writer } = event;
  const lineage = stage.proof?.outputLineage?.[wire?.id];
  const receipt = firing.receipt;
  return wire && lineage?.status === 'attributed' && lineage.writer === writer
    && receipt?.type === 'exec.receipt'
    && attrFirst(receipt, 'activation') === firing.id
    && attrFirst(receipt, 'operation') === firing.type
    && attrFirst(receipt, 'scope') === stage.name
    && attrValues(receipt, 'writes').includes(wire.id)
    && writes(firing).some((candidate) => sameWire(candidate, wire));
}

function latestWrite(trace, id, before) {
  return trace.findLast((event) => (!before || event.stageIndex < before.stageIndex
    || (event.stageIndex === before.stageIndex && event.waveIndex < before.waveIndex))
    && (writes(event.firing).some((wire) => wire.id === id)
      || (event.firing.patch?.retract ?? []).includes(id)));
}

function auditPath(spec, { circuit, meta, reply }) {
  const stages = meta.wireStages ?? [];
  const trace = traceFor(stages);
  const fail = (reason) => ({ ok: false, reason });
  const selection = stages.findLast((stage) => stage.proof?.selectedReply?.status === 'attributed');
  const selected = selection?.proof.selectedReply;
  const published = selected && circuit.get(selected.wire);
  const publication = latestWrite(trace, selected?.wire);
  if (published?.type !== 'chat.reply' || attrFirst(published, 'text') !== reply
      || attrFirst(published, 'result') !== 'answered' || selection !== publication?.stage
      || selected.writer !== publication.writer || !writesWithReceipt(publication, published)) {
    return fail('selected reply has no witnessed publication');
  }

  const moves = attrValues(published, 'moves');
  const move = circuit.get(moves[0]);
  const finding = circuit.get(attrFirst(move, 'finding'));
  const artifact = circuit.get(attrFirst(finding, 'artifact'));
  const publicationRule = publication.firing.evidence?.find((rule) =>
    rule.produced?.some((wire) => sameWire(wire, published))
    && rule.produced.some((wire) => sameWire(wire, move))
    && rule.produced.some((wire) => wire.id === finding?.id
      && wire.type === 'solve.finding'
      && attrFirst(wire, 'artifact') === artifact?.id
      && attrFirst(wire, 'text') === reply)
    && rule.witnesses?.includes(artifact?.id));
  if (moves.length !== 1 || move?.type !== 'discourse.move' || finding?.type !== 'solve.finding'
      || artifact?.type !== 'text.artifact' || attrFirst(finding, 'text') !== reply
      || attrFirst(artifact, 'text') !== reply || !publicationRule
      || !writesWithReceipt(publication, move) || !writesWithReceipt(publication, finding)) {
    return fail('selected reply has no linked artifact publication');
  }

  const invocation = publicationRule.witnesses
    .map((id) => circuit.get(id))
    .find((wire) => wire?.type === 'wire.reply' && attrFirst(wire, 'output') === published.id);
  const invocationWrite = invocation && latestWrite(trace, invocation.id, publication);
  const inputWires = attrValues(invocation, 'input').map((id) => circuit.get(id));
  const goal = inputWires.find((wire) => wire?.type === 'plan.goal');
  const goalWrite = goal && latestWrite(trace, goal.id, invocationWrite);
  const originalGoal = goalWrite && writes(goalWrite.firing).find((wire) => wire.id === goal.id);
  const slots = attrValues(goal, 'steps');
  const intents = attrValues(goal, 'intents');
  const validLength = spec.desiredResult ? slots.length >= spec.steps.length : slots.length === spec.steps.length;
  if (!invocationWrite || !writesWithReceipt(invocationWrite, invocation)
      || !inputWires.includes(artifact) || !goalWrite || !writesWithReceipt(goalWrite, originalGoal)
      || attrFirst(goal, 'status') !== 'ready'
      || !sameRefs(attrValues(originalGoal, 'steps'), slots) || !validLength
      || !sameRefs(attrValues(originalGoal, 'intents'), intents) || intents.length !== slots.length) {
    return fail('selected artifact is not linked to an eligible plan');
  }

  let output = artifact;
  let consumer = publication;
  const path = [];
  const remaining = [...spec.steps];
  for (let index = slots.length - 1; index >= 0; index -= 1) {
    const step = circuit.get(slots[index]);
    const planned = writes(goalWrite.firing).find((wire) => wire.id === step?.id);
    const intent = circuit.get(intents[index]);
    const tags = attrValues(step, 'requires');
    const input = circuit.get(attrFirst(step, 'inputs'));
    if (step?.type !== 'plan.step' || intent?.type !== 'turn.intent' || input?.type !== 'text.artifact'
        || attrFirst(step, 'serves_intent') !== intent.id || attrFirst(step, 'outputs') !== output.id
        || attrFirst(step, 'status') !== 'done' || attrFirst(step, 'order') !== String(index + 1)
        || tags.length === 0
        || !writesWithReceipt(goalWrite, planned)
        || !['cap', 'order', 'serves_intent', 'requires', 'inputs', 'outputs']
          .every((key) => sameRefs(attrValues(planned, key), attrValues(step, key)))) {
      return fail(`planned step ${index + 1} does not bind the required input and output`);
    }
    const producer = latestWrite(trace, output.id, consumer);
    const transform = producer && circuit.get(producer.firing.id);
    const launch = transform && latestWrite(trace, transform.id, producer);
    const providers = attrValues(transform, 'input').map((id) => circuit.get(id))
      .filter((wire) => wire?.type === 'wire.service'
        && tags.every((tag) => attrValues(wire, 'requires').includes(tag))
        && attrFirst(wire, 'cap') === attrFirst(step, 'cap'));
    const service = providers[0];
    const requirement = remaining.at(-1);
    const matches = requirement && tags.includes(requirement.tag)
      && (!requirement.argument || attrFirst(service, requirement.argument[0]) === requirement.argument[1]);
    if (matches) remaining.pop();
    else if (!spec.desiredResult || index === slots.length - 1) {
      return fail(`step ${index + 1} does not satisfy the requested effect or configuration`);
    }
    if (!producer || !launch || providers.length !== 1 || transform.type !== 'wire.transform'
        || attrFirst(transform, 'output') !== output.id
        || attrFirst(output, 'source_wire') !== transform.id
        || !writesWithReceipt(launch, transform)
        || !sameRefs(producer.firing.inputs, attrValues(transform, 'input'))
        || ![step.id, input.id].every((id) => producer.firing.inputs.includes(id))
        || !writesWithReceipt(producer, output) || !writesWithReceipt(producer, step)) {
      return fail(`step ${index + 1} has no eligible executed effect on the selected artifact path`);
    }
    path.unshift({
      requirement: matches ? requirement.tag : null, capabilities: tags,
      step: step.id, service: service.id, invocation: transform.id, artifact: output.id,
    });
    output = input;
    consumer = producer;
  }

  if (remaining.length) return fail('artifact chain omits a required effect');

  const source = latestWrite(trace, output.id, consumer);
  const raw = circuit.get('turn.raw');
  if (!source || !writesWithReceipt(source, output) || !source.firing.inputs.includes(raw?.id)
      || attrFirst(raw, 'text') !== `${spec.request}: ${spec.payload}`
      || attrFirst(output, 'origin') !== 'turn' || attrFirst(output, 'text') !== spec.payload) {
    return fail('artifact chain does not originate in the supplied payload');
  }
  return { ok: true, reply: published.id, goal: goal.id, input: output.id, effects: path };
}

export function scorePlanningTurn(spec, turn) {
  const artifactMatches = turn.reply === spec.expected;
  const path = turn.meta.status === 'answered'
    ? auditPath(spec, turn)
    : { ok: false, reason: `public status is ${turn.meta.status}` };
  let classification = 'pass';
  if (turn.meta.status === 'unsupported') classification = 'unsupported';
  else if (turn.meta.status !== 'answered') classification = 'other-outcome';
  else if (!artifactMatches) classification = 'incorrect-artifact';
  else if (!path.ok) classification = 'unwitnessed-path';
  return { classification, artifactMatches, path };
}

export async function runPlanningAcceptance({ reader = 'hmm-rules', create = createSynthesizer } = {}) {
  if (!NLU_STRATEGIES.includes(reader)) throw new Error(`Unknown reader ${reader}`);
  const synth = await create({ nluStrategy: reader, storage: 'memory', seed: 101 });
  try {
    const observations = [];
    for (const spec of cases) {
      const prompt = `${spec.request}: ${spec.payload}`;
      const turn = await synth.createSession().turn(prompt, { strategyOverride: 'wire' });
      observations.push({
        id: spec.id, reader: synth.nluEngine ?? reader, prompt, expected: spec.expected, reply: turn.reply, status: turn.meta.status,
        ...scorePlanningTurn(spec, turn),
      });
    }
    return observations;
  } finally {
    await synth.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: {
    reader: { type: 'string' }, json: { type: 'boolean' }, strict: { type: 'boolean' },
  } });
  const observations = await runPlanningAcceptance({ reader: values.reader });
  if (values.json) console.log(JSON.stringify(observations, null, 2));
  else for (const { id, classification, path, reply } of observations) {
    console.log(`${id} ${classification} ${path.reason ?? ''}\n  ${JSON.stringify(reply)}`);
  }
  if (values.strict && observations.some(({ classification }) => classification !== 'pass')) process.exitCode = 1;
}
