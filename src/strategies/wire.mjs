import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Circuit } from '../core/circuit.mjs';
import { formatSop, attrFirst, attrValues, parseSop, writeVal } from '../core/sop.mjs';
import { graphRulePrimitive, parseGraphRules } from '../core/graph-rules.mjs';
import { replayWaves } from '../core/wave-executor.mjs';
import { parseWireStages, executeWireStage } from '../core/wire-stages.mjs';
import { auditWaveExecution } from '../core/wave-proof.mjs';
import { factWireSemantics, loadFactContext } from '../core/fact-wires.mjs';
import { segmentWire } from '../core/segment-wire.mjs';
import { materializePriorArtifact } from '../core/session-artifacts.mjs';
import {
  ARTIFACT_KINDS, compileTextData, EMPTY_EXTRACTION_KIND, TEXT_DATA_FILE, TEXT_RULE_TYPES, opTextExtract, opTextOutline, opTextProofread, opTextRewrite, opTextSummarize,
} from '../rewriters/text-tools.mjs';

const WORLD = new URL('../../knowledge/rules/wire/', import.meta.url);
const transforms = new Map([
  ['text.proofread', opTextProofread],
  ['text.summarize', opTextSummarize],
  ['text.rewrite', opTextRewrite],
  ['text.outline', opTextOutline],
  ['text.extract', opTextExtract],
]);

const ref = (id) => writeVal(id, 'ref');
const digest = (text) => createHash('sha256').update(text).digest('hex');

function transform(inputs, node) {
  const service = inputs.find((wire) => wire.type === 'wire.service');
  const step = inputs.find((wire) => wire.type === 'plan.step');
  const op = transforms.get(attrFirst(step, 'cap'));
  if (!op || attrFirst(service, 'cap') !== attrFirst(step, 'cap')) throw new Error(`Unregistered transform on ${node.id}`);
  const circuit = new Circuit(inputs);
  const stepWire = circuit.get(step.id);
  const args = Object.fromEntries(Object.keys(service.attrs)
    .filter((key) => key.startsWith('arg.'))
    .map((key) => [key.slice(4), attrFirst(service, key)]));
  const knowledge = inputs.find((wire) => wire.type === 'wire.text_rules');
  const sop = attrFirst(knowledge, 'sop', '');
  if (!sop || digest(sop) !== attrFirst(knowledge, 'sha256')) throw new Error(`Invalid text-rule snapshot for ${node.id}`);
  op({ circuit, ctx: {}, args, wave: 0, stepWire, textData: compileTextData(parseSop(sop)) });
  const findings = circuit.byType('solve.finding').filter((wire) => ARTIFACT_KINDS.has(attrFirst(wire, 'kind')));
  if (!findings.length) throw new Error(`Transform ${node.id} published no artifact`);
  const output = attrFirst(node, 'output');
  const artifact = circuit.makeWire(output, 'text.artifact', {
    kind: attrFirst(findings[0], 'kind'),
    text: findings.map((wire) => attrFirst(wire, 'text')).join('\n'),
    source_shard: attrFirst(findings[0], 'source_shard'),
    source_wire: node.id,
    origin: 'step',
    status: 'ready',
    reusable: attrFirst(findings[0], 'kind') === EMPTY_EXTRACTION_KIND ? false : undefined,
  }, { kind: 'atom', text: 'string', reusable: 'boolean', source_shard: 'string', source_wire: 'atom', origin: 'atom', status: 'atom' });
  circuit.rewriteWire(step.id, { status: ['done'], outputs: [ref(output)] }, { replace: false });
  return { rewrite: [circuit.get(step.id), artifact] };
}

function reply(inputs, node) {
  const artifact = inputs.find((wire) => wire.type === 'text.artifact');
  const goal = inputs.find((wire) => wire.type === 'plan.goal');
  const text = artifact ? attrFirst(artifact, 'text') : attrFirst(node, 'text');
  if (!text) throw new Error(`Reply ${node.id} has no text input`);
  const circuit = new Circuit();
  const finding = artifact && circuit.makeWire(`${node.id}.finding`, 'solve.finding', {
    kind: attrFirst(artifact, 'kind'), text, artifact: artifact.id,
    source_shard: attrFirst(artifact, 'source_shard', 'wire'),
    source_wire: attrFirst(artifact, 'source_wire', ''),
  }, { kind: 'atom', text: 'string', artifact: 'ref', source_shard: 'string', source_wire: 'atom' });
  const move = circuit.makeWire(`${node.id}.move`, 'discourse.move', {
    order: '1', move: attrFirst(node, 'move'), finding: finding?.id,
  }, { order: 'atom', move: 'atom', finding: 'ref' });
  const result = attrFirst(artifact, 'response_status', attrFirst(node, 'result'));
  const answer = circuit.makeWire(attrFirst(node, 'output'), 'chat.reply', { text, moves: move.id, result },
    { text: 'string', moves: 'ref', result: 'atom' });
  const rewrite = goal ? [{ ...goal, attrs: { ...goal.attrs, status: ['ready'] } }] : [];
  return { add: [finding, move].filter(Boolean), rewrite: [...rewrite, answer] };
}

const EXECUTION_SOURCES = [
  '../core/wave-executor.mjs', '../core/wire-stages.mjs', '../core/sop.mjs',
  '../core/schema-validator.mjs', '../core/circuit.mjs',
];

const INTERFACE_SOURCES = new Map([
  ['graph_rewrite', ['../core/graph-rules.mjs']],
  ['artifact_transform', ['./wire.mjs', '../core/fact-wires.mjs', '../rewriters/text-tools.mjs', '../nlu/reader.mjs']],
  ['publish_reply', ['./wire.mjs']],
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

let programs;
function loadPrograms() {
  if (programs) return programs;
  const interfaces = new Map([
    ['graph_rewrite', ({ entry }, worlds) => new Map([
      [entry, graphRulePrimitive(worlds.flatMap(([, source]) => parseGraphRules(source)))],
    ])],
    ['artifact_transform', ({ ruleWorld }) => {
      if (ruleWorld !== 'native.tools') throw new Error(`Unknown tool world ${ruleWorld}`);
      return new Map([['wire.transform', { execute: transform }], ...factWireSemantics]);
    }],
    ['publish_reply', ({ ruleWorld }) => {
      if (ruleWorld !== 'native.reply') throw new Error(`Unknown reply world ${ruleWorld}`);
      return new Map([['wire.reply', { execute: reply }]]);
    }],
  ]);
  const declarationSop = readFileSync(new URL('stages.sop', WORLD), 'utf8');
  const declarations = [['stages.sop', declarationSop]];
  programs = [...parseWireStages(declarationSop).values()].map((stage) => {
    const bind = interfaces.get(stage.interfaceName);
    if (!bind) throw new Error(`Unsupported stage interface ${stage.interfaceName}`);
    const worlds = stage.entry ? [stage.ruleWorld, ...stage.companionRuleWorlds].map((path) =>
      [path, readFileSync(new URL(path, WORLD), 'utf8')]) : [];
    const program = stageProgram(stage, declarations, worlds);
    return { stage, registry: bind(stage, worlds), program };
  });
  return programs;
}

function executeStage(wires, { stage, registry, program }, { trace, schemaValidator, expectedProgram }) {
  const { name, inputSchema, outputSchema, ruleWorld, companionRuleWorlds } = stage;
  if (expectedProgram && program.fingerprint !== expectedProgram) throw new Error(`Wire program changed for stage ${name}`);
  const schemas = schemaValidator ? new Map([[inputSchema, schemaValidator], [outputSchema, schemaValidator]]) : undefined;
  const result = executeWireStage(wires, stage, registry, { schemas });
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
export async function admitWireTurn({ text, reader, syntaxSopOverride, session, trace, schemaValidator, factContext }) {
  const circuit = new Circuit();
  circuit.addWire(circuit.makeWire('turn.raw', 'wire.raw', { text: String(text ?? '') }, { text: 'string' }));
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
  const header = attrFirst(admitted.byType('wire.header')[0], 'text', '');
  const nlu = syntaxSopOverride !== null && syntaxSopOverride !== undefined
    ? { engine: 'override', text, sop: syntaxSopOverride, valid: Boolean(syntaxSopOverride), ms: 0 }
    : { ...await reader.parse(header), text };
  for (const wire of parseSop(nlu.sop || '')) admitted.addWire(wire);
  admitted.addWire(admitted.makeWire('turn.input', 'wire.turn'));
  admitted.addWire(admitted.makeWire('reply1', 'wire.slot'));
  materializePriorArtifact({
    circuit: admitted, ctx: { session: { lastArtifact: session?.lastArtifact } }, wave: 0,
  });
  for (const wire of parseSop(readFileSync(new URL('services.sop', WORLD), 'utf8'))) admitted.addWire(wire);
  const facts = typeof factContext === 'function' ? await factContext() : loadFactContext(factContext);
  for (const wire of facts) admitted.addWire(wire);
  const rules = formatSop(parseSop(readFileSync(TEXT_DATA_FILE, 'utf8')).filter((wire) => TEXT_RULE_TYPES.has(wire.type)));
  admitted.addWire(admitted.makeWire('turn.text_rules', 'wire.text_rules', { sop: rules, sha256: digest(rules) },
    { sop: 'string', sha256: 'atom' }));
  return { circuit: admitted, nlu, stage: lexical.evidence };
}

export function runWireTurn(circuit, { trace = null, schemaValidator = null, admission = null, fromStage = null, expectedPrograms = {} } = {}) {
  let wires = circuit.wires;
  const stages = admission ? [admission] : [];
  const all = loadPrograms();
  const start = fromStage === null ? 0 : all.findIndex(({ stage }) => stage.name === fromStage);
  if (start < 0) throw new Error(`Unknown wire stage ${fromStage}`);
  for (const program of all.slice(start)) {
    const expectedProgram = expectedPrograms[program.stage.name];
    const result = executeStage(wires, program, { trace, schemaValidator, expectedProgram });
    wires = result.wires;
    stages.push(result.evidence);
    if (result.status !== 'quiescent') break;
  }
  const result = new Circuit(wires);
  const executionStatus = stages.at(-1)?.status;
  const status = executionStatus !== 'quiescent' ? executionStatus
    : attrFirst(result.get('reply1'), 'result', 'blocked');
  return { circuit: result, status, stages, waves: stages.reduce((count, stage) => count + stage.waves.length, 0) };
}
