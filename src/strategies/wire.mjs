import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Circuit } from '../core/circuit.mjs';
import { formatSop, attrFirst, attrValues, parseSop, writeVal } from '../core/sop.mjs';
import { graphRulePrimitive, parseGraphRules } from '../core/graph-rules.mjs';
import { preflightGraphRules } from '../core/graph-rule-preflight.mjs';
import { replayWaves } from '../core/wave-executor.mjs';
import { parseWireStages, executeWireStage } from '../core/wire-stages.mjs';
import { auditWaveExecution } from '../core/wave-proof.mjs';
import { factWireSemantics, loadFactContext } from '../core/fact-wires.mjs';
import { segmentWire } from '../core/segment-wire.mjs';
import { materializePriorArtifact, materializeWireState } from '../core/session-artifacts.mjs';
import {
  compileTextData, extractText, outlineText, proofreadText, readBoundPayload, rewriteRegister,
  summarizeText, TEXT_DATA_FILE, TEXT_RULE_TYPES, wordTokens,
} from '../rewriters/text-tools.mjs';

const WORLD = new URL('../../knowledge/rules/wire/', import.meta.url);
function requiredArgument(args, name) {
  if (!Object.hasOwn(args, name)) throw new Error(`Missing transform argument ${name}`);
  return args[name];
}

const transforms = new Map([
  ['text.proofread', (text, data, args) =>
    proofreadText(text, data, { stages: requiredArgument(args, 'stages').split(/\s+/u) })],
  ['text.summarize', (text, data, args) => {
    const maxSentences = Number(requiredArgument(args, 'max_sentences'));
    if (!Number.isSafeInteger(maxSentences) || maxSentences < 1) throw new Error('Invalid summary limit');
    const stopWords = new Set(wordTokens(requiredArgument(args, 'stop_words')).map(({ t }) => t));
    return summarizeText(text, data.layout, { maxSentences, stopWords });
  }],
  ['text.rewrite', (text, data, args) => rewriteRegister(text, data, requiredArgument(args, 'register'))],
  ['text.outline', (text, data, args) => {
    const format = requiredArgument(args, 'format');
    if (format !== 'numbered' && format !== 'bullets') throw new Error(`Unsupported outline format ${format}`);
    return { text: outlineText(text, data.layout, { bullets: format === 'bullets' }).join('\n') };
  }],
  ['text.extract', (text, data, args) => {
    const name = requiredArgument(args, 'extract');
    const type = data.extractTypes.find((rule) => rule.name === name);
    if (!type) throw new Error(`Unknown extraction type ${name}`);
    const { lines, emptyText } = extractText(text, data.layout, type);
    return { text: emptyText ?? lines.join('\n'), empty: !lines.length };
  }],
]);

const ref = (id) => writeVal(id, 'ref');
const digest = (text) => createHash('sha256').update(text).digest('hex');

const outputSignature = (capability, kind) => JSON.stringify([capability, kind]);

function continuedAbsence(input, legacyBlockedOutputs) {
  if (input?.type === 'wire.transform_skipped') return attrFirst(input, 'absence');
  if (input?.type !== 'text.artifact' || attrFirst(input, 'origin') !== 'step') return null;
  const continuation = attrFirst(input, 'continuation');
  const legacyOutput = outputSignature(attrFirst(input, 'source_shard'), attrFirst(input, 'kind'));
  return continuation === 'stop' || (!continuation && legacyBlockedOutputs.has(legacyOutput)) ? input.id : null;
}

function transform(inputs, node, legacyBlockedOutputs) {
  const service = inputs.find((wire) => wire.type === 'wire.service');
  const step = inputs.find((wire) => wire.type === 'plan.step');
  const cap = attrFirst(step, 'cap');
  const op = transforms.get(cap);
  if (!op || attrFirst(service, 'cap') !== cap) throw new Error(`Unregistered transform on ${node.id}`);
  const circuit = new Circuit(inputs);
  const stepWire = circuit.get(step.id);
  const output = attrFirst(node, 'output');
  const bound = attrValues(stepWire, 'inputs').map((id) => circuit.get(id));
  if (!bound.length || bound.some((wire) => !['text.artifact', 'wire.transform_skipped'].includes(wire?.type))) {
    throw new Error(`Transform ${node.id} has no bound payload`);
  }
  const knowledge = inputs.find((wire) => wire.type === 'wire.text_rules');
  const sop = attrFirst(knowledge, 'sop', '');
  if (!sop || digest(sop) !== attrFirst(knowledge, 'sha256')) throw new Error(`Invalid text-rule snapshot for ${node.id}`);
  const absence = bound.map((wire) => continuedAbsence(wire, legacyBlockedOutputs)).find(Boolean);
  if (absence) {
    circuit.rewriteWire(step.id, { status: ['blocked'] }, { replace: false });
    const skipped = circuit.makeWire(output, 'wire.transform_skipped', {
      absence, invocation: node.id,
    }, { absence: 'ref', invocation: 'ref' });
    return { rewrite: [circuit.get(step.id), skipped] };
  }
  const args = Object.fromEntries(Object.keys(service.attrs)
    .filter((key) => key.startsWith('arg.'))
    .map((key) => [key.slice(4), attrFirst(service, key)]));
  const payload = readBoundPayload(circuit, stepWire)?.text;
  if (!payload) throw new Error(`Transform ${node.id} has no bound payload`);
  const { text, empty } = op(payload, compileTextData(parseSop(sop)), args);
  const kind = attrFirst(service, empty ? 'empty_artifact_kind' : 'artifact_kind');
  if (!text || !kind) throw new Error(`Transform ${node.id} published no artifact`);
  const artifact = circuit.makeWire(output, 'text.artifact', {
    kind,
    text,
    source_shard: cap,
    source_wire: node.id,
    origin: 'step',
    status: 'ready',
    reusable: empty ? attrFirst(service, 'empty_reusable') : undefined,
    continuation: empty ? attrFirst(service, 'empty_continuation') : undefined,
  }, {
    kind: 'atom', text: 'string', reusable: 'boolean', continuation: 'atom',
    source_shard: 'string', source_wire: 'atom', origin: 'atom', status: 'atom',
  });
  circuit.rewriteWire(step.id, { status: ['done'], outputs: [ref(output)] }, { replace: false });
  return { rewrite: [circuit.get(step.id), artifact] };
}

function projectField(inputs, node) {
  const circuit = new Circuit(inputs);
  const step = circuit.get(attrFirst(node, 'step'));
  const source = circuit.get(attrFirst(node, 'source'));
  const output = attrFirst(node, 'output');
  const values = attrValues(source, attrFirst(node, 'field'));
  if (step?.type !== 'plan.step' || attrFirst(step, 'cap') !== 'evidence.project'
    || attrFirst(step, 'status') !== 'executable' || !source
    || !attrValues(step, 'inputs').includes(source.id) || !attrValues(step, 'outputs').includes(output)
    || values.length !== 1 || !values[0].trim()) {
    throw new Error(`Invalid bound field projection on ${node.id}`);
  }
  const artifact = circuit.makeWire(output, 'text.artifact', {
    kind: attrFirst(node, 'kind'), text: values[0], evidence: source.id, source_wire: source.id,
    reusable: attrFirst(node, 'reusable'), origin: 'step', status: 'ready',
  }, { kind: 'atom', text: 'string', evidence: 'ref', source_wire: 'atom',
    reusable: 'boolean', origin: 'atom', status: 'atom' });
  circuit.rewriteWire(step.id, { status: ['done'] }, { replace: false });
  return { rewrite: [circuit.get(step.id), artifact] };
}

const EXECUTION_SOURCES = [
  '../core/wave-executor.mjs', '../core/wire-stages.mjs', '../core/sop.mjs',
  '../core/schema-validator.mjs', '../core/circuit.mjs',
];

const INTERFACE_SOURCES = new Map([
  ['graph_rewrite', ['../core/graph-rules.mjs', '../core/graph-rule-preflight.mjs']],
  ['artifact_transform', ['./wire.mjs', '../core/fact-wires.mjs', '../rewriters/text-tools.mjs', '../nlu/reader.mjs']],
  ['delimited_text', ['../core/segment-wire.mjs']],
]);

export function fingerprintWireProgram({ worlds, semanticVersion }) {
  const ruleWorlds = worlds.map(([path, source]) => ({ path, sha256: digest(source) }));
  return {
    ruleWorlds, semanticVersion,
    fingerprint: digest(JSON.stringify([ruleWorlds, semanticVersion])),
  };
}

function stageProgram(stage, declarations, sources = []) {
  const files = [...EXECUTION_SOURCES, ...INTERFACE_SOURCES.get(stage.interfaceName)];
  const semanticVersion = digest(JSON.stringify(files.map((path) =>
    [path, digest(readFileSync(new URL(path, import.meta.url)))])));
  return fingerprintWireProgram({ worlds: [...declarations, ...sources], semanticVersion });
}

const programs = new Map();
const checkedPrograms = new WeakMap();

function checkProgramRules(loaded, schemaValidator) {
  const revision = schemaValidator?.revision;
  const previous = schemaValidator && checkedPrograms.get(schemaValidator);
  const checked = previous?.revision === revision ? previous?.programs : undefined;
  if (checked?.has(loaded)) return;

  for (const { stage, ruleGroups } of loaded) {
    for (const { world, rules } of ruleGroups) {
      if (schemaValidator || world.startsWith('overlay:')) {
        preflightGraphRules(rules, stage, { schemaValidator, world });
      }
    }
  }
  if (schemaValidator) {
    const validated = checked ?? new WeakSet();
    validated.add(loaded);
    checkedPrograms.set(schemaValidator, { revision, programs: validated });
  }
}

function loadPrograms(declarationFile = 'stages.sop', overlays = {}, schemaValidator) {
  const hasOverlays = Object.keys(overlays).length > 0;
  const cached = !hasOverlays && programs.get(declarationFile);
  if (cached) {
    if (schemaValidator) checkProgramRules(cached, schemaValidator);
    return cached;
  }
  const interfaces = new Map([
    ['graph_rewrite', (stage, worlds, ruleGroups) => {
      const rules = ruleGroups.flatMap(({ rules }) => rules);
      if (new Set(rules.map(({ id }) => id)).size !== rules.length) {
        throw new Error(`Duplicate graph rule ID in stage ${stage.name}`);
      }
      return new Map([[stage.entry, graphRulePrimitive(rules)]]);
    }],
    ['artifact_transform', ({ ruleWorld }, worlds) => {
      if (ruleWorld !== 'native.tools') throw new Error(`Unknown tool world ${ruleWorld}`);
      // Snapshots from before artifacts carried explicit continuation use the
      // installed providers' declared empty output kinds.
      const legacyBlockedOutputs = new Set(worlds.flatMap(([, source]) => parseSop(source))
        .filter((wire) => wire.type === 'wire.service' && attrFirst(wire, 'empty_continuation') === 'stop')
        .map((wire) => outputSignature(attrFirst(wire, 'cap'), attrFirst(wire, 'empty_artifact_kind'))));
      return new Map([
        ['wire.transform', { execute: (inputs, node) => transform(inputs, node, legacyBlockedOutputs) }],
        ['wire.project', { execute: projectField }], ...factWireSemantics,
      ]);
    }],
  ]);
  const declarationSop = readFileSync(new URL(declarationFile, WORLD), 'utf8');
  const declarations = [[declarationFile, declarationSop]];
  const stages = parseWireStages(declarationSop);
  for (const [name, source] of Object.entries(overlays)) {
    if (stages.get(name)?.interfaceName !== 'graph_rewrite' || typeof source !== 'string' || !source.trim()) {
      throw new Error(`Invalid graph rule overlay for stage ${name}`);
    }
  }
  const loaded = [...stages.values()].map((stage) => {
    const bind = interfaces.get(stage.interfaceName);
    if (!bind) throw new Error(`Unsupported stage interface ${stage.interfaceName}`);
    const paths = stage.entry ? [stage.ruleWorld, ...stage.companionRuleWorlds] : stage.companionRuleWorlds;
    const worlds = paths.map((path) => [path, readFileSync(new URL(path, WORLD), 'utf8')]);
    if (Object.hasOwn(overlays, stage.name)) worlds.push([`overlay:${stage.name}`, overlays[stage.name]]);
    const program = stageProgram(stage, declarations, worlds);
    const ruleGroups = stage.interfaceName === 'graph_rewrite'
      ? worlds.map(([world, source]) => ({ world, rules: parseGraphRules(source) })) : [];
    return { stage, registry: bind(stage, worlds, ruleGroups), program, ruleGroups };
  });
  if (schemaValidator || hasOverlays) checkProgramRules(loaded, schemaValidator);
  if (!hasOverlays) programs.set(declarationFile, loaded);
  return loaded;
}

function executeStage(wires, { stage, registry, program }, { trace, schemaValidator, expectedProgram }) {
  const { name, inputSchema, outputSchema, ruleWorld, companionRuleWorlds } = stage;
  if (expectedProgram && program.fingerprint !== expectedProgram) throw new Error(`Wire program changed for stage ${name}`);
  const schemas = schemaValidator ? new Map([[inputSchema, schemaValidator], [outputSchema, schemaValidator]]) : undefined;
  const result = executeWireStage(wires, stage, registry, { schemas, captureInterruptions: true });
  const { initial } = result;
  trace?.record(`${name} input (${inputSchema})`, 'wire', formatSop(initial));
  if (trace) {
    for (const [index, wave] of result.waves.entries()) {
      const label = wave.firings.map((firing) => `${firing.type} @${firing.id}`).join(', ');
      trace.record(`${name} wave ${wave.number}: ${label}`, 'wire',
        formatSop(replayWaves(initial, result.waves.slice(0, index + 1))));
    }
  }
  trace?.record(`${name} output (${outputSchema})`, 'wire', formatSop(result.wires));
  const evidence = {
    name, inputSchema, outputSchema, ruleWorld, companionRuleWorlds, program, status: result.status,
    pending: result.pending, diagnostics: result.diagnostics, waves: result.waves,
    proof: auditWaveExecution({ input: initial, execution: result, replyId: 'reply1',
      trackOutputs: result.outputs.map(({ id }) => id) }),
  };
  return { ...result, evidence };
}

/** Admit raw text, deterministic lexical boundaries, reader syntax and session snapshots. */
export async function admitWireTurn({ text, reader, syntaxSopOverride, session, trace, schemaValidator, factContext, wireServicesSop = '' }) {
  const circuit = new Circuit();
  circuit.addWire(circuit.makeWire('turn.raw', 'wire.raw', { text: String(text ?? '') }, { text: 'string' }));
  circuit.addWire(circuit.makeWire('reply1', 'wire.slot'));
  const admissionSop = readFileSync(new URL('admission.sop', WORLD), 'utf8');
  const stage = parseWireStages(admissionSop).get('lexical_admission');
  if (stage.interfaceName !== 'delimited_text' || stage.entry !== 'wire.segment') {
    throw new Error(`Unsupported stage admission interface ${stage.interfaceName}`);
  }
  const boundarySop = readFileSync(new URL(stage.ruleWorld, WORLD), 'utf8');
  for (const wire of parseSop(boundarySop)) circuit.addWire(wire);
  const registry = new Map([[stage.entry, { execute: segmentWire }]]);
  const program = stageProgram(stage, [['admission.sop', admissionSop]], [[stage.ruleWorld, boundarySop]]);
  const lexical = executeStage(circuit.wires, { stage, registry, program }, { trace, schemaValidator });
  const admitted = new Circuit(lexical.wires);
  if (lexical.status !== 'quiescent') {
    return { circuit: admitted, nlu: { text, valid: false, sop: '' }, stage: lexical.evidence };
  }
  const header = attrFirst(admitted.byType('wire.header')[0], 'text', '');
  const nlu = syntaxSopOverride !== null && syntaxSopOverride !== undefined
    ? { engine: 'override', text, sop: syntaxSopOverride, valid: Boolean(syntaxSopOverride), ms: 0 }
    : { ...await reader.parse(header), text };
  for (const wire of parseSop(nlu.sop || '')) admitted.addWire(wire);
  admitted.addWire(admitted.makeWire('turn.input', 'wire.turn'));
  materializePriorArtifact({
    circuit: admitted, ctx: { session: { lastArtifact: session?.lastArtifact } }, wave: 0,
  });
  materializeWireState(admitted, session);
  for (const path of ['services.sop', 'provider-policies.sop']) {
    for (const wire of parseSop(readFileSync(new URL(path, WORLD), 'utf8'))) admitted.addWire(wire);
  }
  for (const wire of parseSop(wireServicesSop)) {
    if (wire.type !== 'wire.service' || admitted.get(wire.id)) throw new Error(`Invalid additional wire service ${wire.id}`);
    admitted.addWire(wire);
  }
  const facts = typeof factContext === 'function' ? await factContext() : loadFactContext(factContext);
  for (const wire of facts) admitted.addWire(wire);
  const rules = formatSop(parseSop(readFileSync(TEXT_DATA_FILE, 'utf8')).filter((wire) => TEXT_RULE_TYPES.has(wire.type)));
  admitted.addWire(admitted.makeWire('turn.text_rules', 'wire.text_rules', { sop: rules, sha256: digest(rules) },
    { sop: 'string', sha256: 'atom' }));
  return { circuit: admitted, nlu, stage: lexical.evidence };
}

function reportInterruption(wires, interruption, stages, { trace, schemaValidator, expectedPrograms }) {
  const observation = {
    id: `interruption.${interruption.name}`, type: 'wire.interruption', attrs: {
      stage: [writeVal(interruption.name)], status: [writeVal(interruption.status)],
      ...(interruption.pending.length && { pending: interruption.pending.map((id) => writeVal(id, 'string')) }),
      diagnostics: [writeVal(JSON.stringify(interruption.diagnostics), 'string')],
    },
  };
  trace?.record('Environment observed an interruption', 'wire', formatSop([observation]));
  let observed = [...wires, observation];
  for (const program of loadPrograms('environment-stages.sop')) {
    const result = executeStage(observed, program, {
      trace, schemaValidator, expectedProgram: expectedPrograms[program.stage.name],
    });
    stages.push(result.evidence);
    observed = result.wires;
    if (result.status !== 'quiescent') break;
  }
  return observed;
}

/** Compile the installed program and any instance-local SOP rules for execution and replay. */
export function compileWireTurn(overlays = {}, { schemaValidator } = {}) {
  if (!overlays || Array.isArray(overlays) || typeof overlays !== 'object') throw new Error('Invalid wire stage overlays');
  const stages = loadPrograms('stages.sop', overlays, schemaValidator);
  if (schemaValidator) loadPrograms('environment-stages.sop', {}, schemaValidator);
  return (circuit, options) => runWireStages(stages, circuit, options);
}

export function runWireTurn(circuit, options) {
  return runWireStages(loadPrograms(), circuit, options);
}

function runWireStages(all, circuit, { trace = null, schemaValidator = null, admission = null, fromStage = null, expectedPrograms = {} } = {}) {
  let wires = circuit.wires;
  const stages = admission ? [admission] : [];
  const start = fromStage === null ? 0 : all.findIndex(({ stage }) => stage.name === fromStage);
  if (start < 0) throw new Error(`Unknown wire stage ${fromStage}`);
  let interrupted = admission && admission.status !== 'quiescent' ? admission : null;
  for (const program of interrupted ? [] : all.slice(start)) {
    const expectedProgram = expectedPrograms[program.stage.name];
    const result = executeStage(wires, program, { trace, schemaValidator, expectedProgram });
    wires = result.wires;
    stages.push(result.evidence);
    if (result.status !== 'quiescent') {
      interrupted = result.evidence;
      break;
    }
  }
  if (interrupted) wires = reportInterruption(wires, interrupted, stages, { trace, schemaValidator, expectedPrograms });
  const result = new Circuit(wires);
  const status = interrupted?.status ?? attrFirst(result.get('reply1'), 'result', 'blocked');
  return { circuit: result, status, stages, waves: stages.reduce((count, stage) => count + stage.waves.length, 0) };
}
