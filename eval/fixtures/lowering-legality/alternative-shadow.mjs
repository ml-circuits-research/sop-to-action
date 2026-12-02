import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { Circuit } from '../../../src/core/circuit.mjs';
import { preflightGraphRules } from '../../../src/core/graph-rule-preflight.mjs';
import { graphRulePrimitive, parseGraphRules } from '../../../src/core/graph-rules.mjs';
import { attrFirst, parseSop, writeVal } from '../../../src/core/sop.mjs';
import { executeWireStage, parseWireStages } from '../../../src/core/wire-stages.mjs';
import { compileWireProgram, createSynthesizer } from '../../../src/runtime/program.mjs';
import { replayInformationPanel } from './replay.mjs';
import { compileLegalityCheck } from './run.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const fixed = compileLegalityCheck();
const extended = compileLegalityCheck({ alternatives: true });

function compileConsumerCheck() {
  const { validator } = compileWireProgram(null, 'plan_to_tool');
  validator.loadSchemaText(read('schema.sop') + '\n' + read('alternatives-schema.sop'));
  const [stage] = parseWireStages(read('reply-stage.sop')).values();
  const rules = parseGraphRules(read('alternative-reply.sop'));
  preflightGraphRules(rules, stage, { schemaValidator: validator, world: 'alternative-reply.sop' });
  const registry = new Map([['exec.graph', graphRulePrimitive(rules, { maxFirings: 128 })]]);
  const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
  const mark = (circuit, type, wire, key) => circuit.addWire(circuit.makeWire(
    'experiment.' + type + '.' + wire.id, 'legality.' + type, { [key]: wire.id }, { [key]: 'ref' },
  ));
  return (facts, bundles, targets, renders, replies) => {
    if (!renders.length || !replies.length) return { observed: false, baseline: null, verified: null, violations: [] };
    const baseline = validator.validate(facts, { strictUnknownTypes: true }).ok;
    if (!baseline) return { observed: true, baseline, verified: false, violations: ['schema'] };
    const circuit = new Circuit([...facts, ...bundles]);
    for (const wire of targets) mark(circuit, 'target', wire, 'activation');
    for (const wire of renders) mark(circuit, 'observed_render', wire, 'render');
    for (const wire of replies) mark(circuit, 'observed_reply', wire, 'reply');
    const outcome = executeWireStage(circuit.wires, stage, registry, { schemas, maxWaves: 16, maxFirings: 128 });
    if (outcome.status !== 'quiescent') throw new Error('Incomplete consumer check: ' + outcome.status);
    const violations = outcome.outputs.map(wire => attrFirst(wire, 'kind'));
    return { observed: true, baseline, verified: violations.length === 0, violations };
  };
}

const consumerCheck = compileConsumerCheck();
const stagePort = (turn, name, port) => parseSop(turn.stages.find(stage => stage.name === name)?.[port] ?? '');
const change = (wire, key, value, kind) => { wire.attrs[key] = [writeVal(value, kind)]; };
const address = (facts, id) => facts.find(wire => wire.id === id);
const one = (facts, type) => facts.find(wire => wire.type === type);
const lookupResult = (facts, choice, side) => facts.find(wire => wire.type === 'tool.result'
  && attrFirst(wire, 'step') === attrFirst(choice, side));

function mutateLowering(source, targets, choice, operation) {
  if (operation === 'swap-priority') {
    [choice.attrs.exact, choice.attrs.fallback] = [choice.attrs.fallback, choice.attrs.exact];
  } else if (operation === 'lose-alternate') {
    targets.splice(targets.findIndex(wire => attrFirst(wire, 'input') === attrFirst(choice, 'fallback')), 1);
  } else if (operation === 'rewrite-operand') {
    change(address(source, attrFirst(choice, 'fallback')), 'label', 'different entity', 'string');
  } else if (operation === 'detach-evidence') {
    const alt = address(source, attrFirst(choice, 'alternative'));
    if (alt.type === 'plan.lexical_alternative') {
      const path = address(source, attrFirst(alt, 'path'));
      change(path, 'terminal', 'urn:fixture:other', 'string');
    } else {
      const noun = source.find(wire => wire.type === 'syntax.nominal' && wire.id !== attrFirst(alt, 'nominal'));
      change(alt, 'nominal', noun.id, 'ref');
    }
  }
}

function mutateConsumer(facts, renders, replies, choiceId, operation) {
  const choice = address(facts, choiceId);
  const reply = address(facts, replies[0].id);
  const render = address(facts, renders[0].id);
  const literal = lookupResult(facts, choice, 'exact');
  const fallback = lookupResult(facts, choice, 'fallback');
  if (operation === 'literal-nonmiss') {
    change(literal, 'status', 'unavailable');
  } else if (operation === 'swap-consumer') {
    const alternate = attrFirst(reply, 'source') === literal.id ? fallback : literal;
    change(reply, 'source', alternate.id, 'ref');
    if (attrFirst(alternate, 'status') === 'found') change(reply, 'text', attrFirst(alternate, 'value'), 'string');
    render.attrs.input = [writeVal(alternate.id, 'ref'), writeVal(attrFirst(reply, 'template'), 'ref')];
  } else if (operation === 'detach-lookup-receipt') {
    const receipt = facts.find(wire => wire.type === 'exec.receipt' && attrFirst(wire, 'scope') === 'tool_execution'
      && wire.attrs.writes?.includes(writeVal(fallback.id)));
    change(receipt, 'scope', 'realization');
  }
}

function shadowRow(turn, id) {
  const source = stagePort(turn, 'plan_to_tool', 'input');
  const targets = stagePort(turn, 'plan_to_tool', 'output');
  const choice = one(source, 'plan.label_choice');
  if (!choice || !targets.some(wire => wire.type === 'tool.lookup')) {
    return { id, observed: targets.length > 0, alternative: false };
  }
  const original = extended(source, targets);
  const facts = turn.circuit.wires;
  const renders = stagePort(turn, 'result_to_reply', 'output').filter(wire => wire.type === 'cnl.render');
  const replies = stagePort(turn, 'realization', 'output').filter(wire => wire.type === 'chat.reply');
  const consumer = original.legality
    ? consumerCheck(facts, original.bundles, targets, renders, replies)
    : { observed: false, baseline: null, verified: null, violations: [] };
  const mutants = [];
  for (const id of ['swap-priority', 'lose-alternate', 'rewrite-operand', 'detach-evidence']) {
    const sourceCopy = structuredClone(source);
    const targetCopy = structuredClone(targets);
    mutateLowering(sourceCopy, targetCopy, address(sourceCopy, choice.id), id);
    const changed = extended(sourceCopy, targetCopy);
    mutants.push({ id, boundary: 'lowering', expected: false, baseline: changed.baseline, accepted: changed.legality });
  }
  if (consumer.observed) {
    const replySource = attrFirst(replies[0], 'source');
    const alternateSuppliedReply = replySource === lookupResult(facts, choice, 'fallback')?.id;
    const operations = ['swap-consumer', 'detach-lookup-receipt', ...(alternateSuppliedReply ? ['literal-nonmiss'] : [])];
    for (const id of operations) {
      const mutated = structuredClone(facts);
      mutateConsumer(mutated, renders, replies, choice.id, id);
      const changed = consumerCheck(mutated, original.bundles, targets, renders, replies);
      mutants.push({ id, boundary: 'selection', expected: false, baseline: changed.baseline, accepted: changed.verified });
    }
  }
  const execution = turn.stages.find(stage => stage.name === 'tool_execution');
  const probes = Object.fromEntries(['exact', 'fallback'].map(side => {
    const step = attrFirst(choice, side);
    const invocation = targets.find(wire => attrFirst(wire, 'input') === step);
    const wave = execution?.waves.find(wave => wave.firings.some(firing => firing.id === invocation?.id));
    return [side, { status: attrFirst(lookupResult(facts, choice, side), 'status'), wave: wave?.number }];
  }));
  return {
    id, observed: true, alternative: true, production: turn.meta.status, probes,
    fixed: fixed(source, targets).legality, lowering: original.legality,
    loweringViolations: original.ruleViolations, consumer, mutants,
  };
}

export async function runConstructedPriorityControl() {
  const app = await createSynthesizer({ storage: 'memory', nluReader: { name: 'controlled' }, records: parseSop([
    '@literal.record kb.record label="The Water Cycle" relation=description value="The literal record wins." source=fixture source_id="fixture:literal"',
    '@alternate.record kb.record label="Water Cycle" relation=description value="The alternate record is also available." source=fixture source_id="fixture:alternate"',
  ].join('\n')) });
  try {
    const turn = await app.createSession().turn('What is the water cycle?', { captureStages: true, syntaxSopOverride: [
      '@clause syntax.clause form=interrogative verb="is" subject=$term complement=$wh',
      '@term syntax.nominal dependent="the" dependent="water" head="cycle"',
      '@wh syntax.nominal head="What"',
    ].join('\n') });
    const row = shadowRow(turn, 'constructed-both-found');
    return { ...row, reply: turn.reply };
  } finally {
    await app.close();
  }
}

export async function runAlternativeShadow(pack) {
  const { outcomes, ...metadata } = await replayInformationPanel(shadowRow, pack);
  const alternatives = outcomes.filter(row => row.alternative);
  const mutants = alternatives.flatMap(row => row.mutants);
  return {
    ...metadata, turns: outcomes.length, alternatives: alternatives.length,
    noObservedLowering: outcomes.filter(row => !row.observed).length,
    otherLowerings: outcomes.filter(row => row.observed && !row.alternative).length,
    fixedAccepted: alternatives.filter(row => row.fixed).length,
    expandedLoweringVerified: alternatives.filter(row => row.lowering).length,
    consumerObserved: alternatives.filter(row => row.consumer.observed).length,
    consumerVerified: alternatives.filter(row => row.consumer.verified).length,
    mutants: Object.fromEntries(['lowering', 'selection'].map(boundary => {
      const cases = mutants.filter(row => row.boundary === boundary);
      return [boundary, {
        total: cases.length,
        schemaAccepted: cases.filter(row => row.baseline).length,
        verifierAccepted: cases.filter(row => row.accepted).length,
      }];
    })),
    rows: alternatives,
    constructedPriority: await runConstructedPriorityControl(),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { pack: { type: 'string' } } });
  console.log(JSON.stringify(await runAlternativeShadow(values.pack), null, 2));
}
