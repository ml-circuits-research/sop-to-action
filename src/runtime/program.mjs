import { executeReshape } from './reshape.mjs';
import { verifySpanMap } from './span-map.mjs';
import { sliceRequestRegion, verifyAnswerProjection } from './answer-projection.mjs';
import { projectSurfaceOccurrence } from './surface-occurrence.mjs';
import { checkLabelIdentity } from './label-identity.mjs';
import { checkTerminalConstituent } from './terminal-constituent.mjs';
import { summarizeNamedArticle } from './article-summary.mjs';
import { assembleNominalPhrases } from './nominal-phrase.mjs';
import { lexicalSpans } from '../nlu/lexical-spans.mjs';
import { compareFields } from './field-compare.mjs';
import { scanEdits, applyEdits } from './span-edit.mjs';
import { selectSourceExcerpt } from './source-excerpt.mjs';
import { composeBounded } from './bounded-composition.mjs';
import { readGraphPath } from './graph-path.mjs';
import { composeText } from './composition.mjs';
import { render, renderTemplateValue } from '../../libs/realization/src/render.mjs';
import { lookup, graphLookup } from '../../libs/execution/src/lookup.mjs';
import { createStageStrategies } from '../../libs/stages.mjs';
import { sessionFrame } from '../../libs/memory/src/session-frame.mjs';
import { openConversationHistory } from '../../libs/memory/src/history.mjs';
import { searchStateSpace, executeStatePlan } from './state-space.mjs';
import { verifySourceEnvelope } from '../nlu/source-envelope.mjs';
import { segmentExtract, selectExtract, joinExtract } from './extract.mjs';
import { executeTextTransform } from './text-transform.mjs';
import { executeSequence } from './sequence.mjs';
import { parseExpressionIr } from './expression-ir.mjs';
import { verifyActionLayout } from './action-layout.mjs';
import { scanSource } from './source-scan.mjs';
import { executeArithmetic } from './arithmetic.mjs';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { Circuit } from '../core/circuit.mjs';
import { parseSop, formatSop, attrFirst, attrValues } from '../core/sop.mjs';
import { parseWireStages, executeWireStage } from '../core/wire-stages.mjs';
import { mergeWireDefaults } from '../core/wire-context.mjs';
import { graphRulePrimitive, parseGraphRules } from '../core/graph-rules.mjs';
import { preflightGraphRules } from '../core/graph-rule-preflight.mjs';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { openKnowledgeStore } from '../knowledge-pack/store.mjs';
import { createNluReader } from '../nlu/reader.mjs';

const knowledge = new URL('../../knowledge/', import.meta.url);
const read = (path) => readFileSync(new URL(path, knowledge), 'utf8');
const file = (path) => fileURLToPath(new URL(path, knowledge));
const syntaxSchema = fileURLToPath(new URL('../../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url));
const schemaFiles = ['semantic/discourse-act', 'semantic/edit-quantity', 'semantic/edit-quantity-set', 'execution/source-scan', 'semantic/source-forms', 'semantic/source-answer', 'semantic/literal-ownership', 'semantic/action-layout-anchor', 'semantic/action-application', 'execution/action-layout', 'execution/expression-ir', 'planning/expression-authority', 'semantic/surface-relation', 'execution/surface-occurrence', 'semantic/answer-obligation', 'execution/answer-projection', 'execution/reshape', 'planning/reshape', 'planning/reshape-effect', 'planning/reshape-effect-target', 'execution/span-map', 'planning/request-coverage', 'syntax/normalization', 'syntax/lexical-span', 'semantic/reference', 'semantic/artifact-reference', 'semantic/resolution-state', 'semantic/nominal-phrase', 'semantic/terminal-constituent', 'semantic/lexical-definition', 'semantic/supplied-directive', 'semantic/directive-relation', 'syntax/source-envelope', 'data/record', 'data/edge', 'data/label', 'planning/plan', 'planning/fiction', 'planning/edit-source', 'planning/edit-concision', 'planning/document-grounding', 'planning/document-act', 'planning/document-compose', 'planning/edit-method', 'dialogue/edit', 'execution/span-edit', 'execution/field-compare', 'planning/claims', 'planning/claim-method', 'dialogue/claims', 'planning/output-bound', 'planning/bounded-description', 'planning/factual-paragraph', 'planning/place-topic', 'dialogue/source-excerpt', 'dialogue/bound-source', 'dialogue/unplanned-bound', 'dialogue/bounded-composition', 'planning/graph-path', 'planning/state-space', 'dialogue/composition', 'planning/request-ports', 'planning/label-alternative', 'planning/label-identity', 'planning/arithmetic', 'planning/sequence', 'planning/text-transform', 'planning/artifact', 'planning/artifact-revision', 'planning/description', 'planning/supplied-nominal', 'planning/supplied-nominal-operation', 'planning/extract-source', 'planning/extract', 'planning/article-summary', 'execution/extract', 'execution/arithmetic', 'execution/stage', 'execution/rule', 'execution/tools', 'dialogue/realization', 'dialogue/session-artifact', 'dialogue/session-history'];

function validate(validator, wires, referenceWires = []) {
  const check = validator.validate(wires, { strictUnknownTypes: true, referenceWires });
  if (!check.ok) throw new Error(`Invalid stage circuit: ${JSON.stringify(check.violations[0])}`);
}

function compile(validator, store, stageName, strategies) {
  const declaration = read('stages/program.sop');
  const stages = parseWireStages(declaration);
  if (stageName !== undefined && !stages.has(stageName)) throw new Error(`Unknown stage ${stageName}`);
  const selected = stageName === undefined ? [...stages.values()] : [stages.get(stageName)];
  return selected.map((declared) => {
    const patch = strategies.program(declared.name);
    const stage = patch ? { ...declared, ...patch,
      ruleWorld: patch.ruleWorlds?.[0] ?? declared.ruleWorld } : declared;
    const source = stage.ruleWorlds.map(path => read('stages/' + path)).join('\n');
    const bindings = stage.bindingWorlds.map(path => read('stages/' + path)).join('\n');
    const preferences = read('preferences/' + stage.preferenceWorld);
    const context = stage.contextWorlds.map(read);
    const settings = parseSop(preferences);
    const budgets = settings.filter((w) => w.type === 'wire.stage_preference');
    validate(validator, settings);
    if (budgets.length !== 1 || attrFirst(budgets[0], 'stage') !== stage.name) throw new Error(`Invalid budget for ${stage.name}`);
    const defaults = [...settings.filter((w) => w !== budgets[0]), ...context.flatMap(parseSop)];
    validate(validator, defaults);
    if (defaults.some((w) => !stage.inputTypes.has(w.type))) throw new Error(`Undeclared default in ${stage.name}`);
    const limits = { maxWaves: Number(attrFirst(budgets[0], 'max_waves')), maxFirings: Number(attrFirst(budgets[0], 'max_firings')) };
    const registry = new Map();
    const primitives = new Map([
      ['assemble_nominal_phrases', assembleNominalPhrases],
      ['read_graph_path', (inputs, node) => readGraphPath(store, inputs, node)],
      ['search_state_space', searchStateSpace],
      ['execute_state_plan', executeStatePlan],
      ['field_compare', (inputs, node) => compareFields(inputs, node, (type, field) => validator.declaresSlot(type, field))],
      ['reshape', executeReshape],
      ['verify_span_map', verifySpanMap],
      ['request_region', sliceRequestRegion],
      ['project_surface_occurrence', projectSurfaceOccurrence],
      ['verify_answer_projection', verifyAnswerProjection],
      ['edit_scan', scanEdits],
      ['edit_apply', applyEdits],
      ['select_source_excerpt', selectSourceExcerpt],
      ['compose_bounded', composeBounded],
      ['compose_text', composeText],
      ['segment_extract', segmentExtract],
      ['select_extract', selectExtract],
      ['join_extract', joinExtract],
      ['check_label_identity', (inputs, node) => checkLabelIdentity(store, inputs, node)],
      ['check_terminal_constituent', checkTerminalConstituent],
      ['article_summary', (inputs, node) => summarizeNamedArticle(store, inputs, node)],
      ['indexed_lookup', (inputs, node) => lookup(store, inputs, node)],
      ['graph_lookup', (inputs, node) => graphLookup(store, inputs, node)],
      ['render_template', render],
      ['render_template_value', renderTemplateValue],
      ['parse_expression_ir', parseExpressionIr],
      ['verify_action_layout', verifyActionLayout],
      ['scan_source', scanSource],
      ['arithmetic', executeArithmetic],
      ['sequence_math', executeSequence],
      ['text_transform', executeTextTransform],
    ]);
    if (!['graph_rewrite', 'native'].includes(stage.interfaceName)) throw new Error(`Unknown interpreter ${stage.interfaceName}`);
    if (stage.interfaceName === 'graph_rewrite') {
      validate(validator, parseSop(source));
      const rules = parseGraphRules(source);
      if (new Set(rules.map(rule => rule.id)).size !== rules.length) throw new Error(`Duplicate rule ID in ${stage.name}`);
      preflightGraphRules(rules, stage, { schemaValidator: validator, world: stage.ruleWorlds.join(', ') });
      registry.set(stage.entry, graphRulePrimitive(rules, { maxFirings: limits.maxFirings }));
    }
    const nativeBindings = parseSop(stage.interfaceName === 'native' ? source + '\n' + bindings : bindings);
    validate(validator, nativeBindings);
    for (const binding of nativeBindings) {
      const type = attrFirst(binding, 'type');
      const execute = primitives.get(attrFirst(binding, 'primitive'));
      if (binding.type !== 'exec.binding' || !execute || registry.has(type)
        || !(stage.inputTypes.has(type) || stage.internalTypes.has(type))) throw new Error(`Invalid binding ${binding.id}`);
      registry.set(type, { execute });
    }
    const fingerprint = createHash('sha256').update(JSON.stringify([declaration, source, bindings, preferences, ...context])).digest('hex');
    return { stage, registry, defaults, limits, fingerprint };
  });
}

export function compileWireProgram(store, stageName, { stageStrategies = {} } = {}) {
  const validator = new SchemaValidator([...schemaFiles.map((name) => file('schema/' + name + '.sop')), syntaxSchema]);
  const strategies = createStageStrategies(stageStrategies);
  return { validator, program: compile(validator, store, stageName, strategies), strategies };
}

function latestTypedFrame(history, sessionId, types, beforeTurn) {
  let chosen = null;
  for (const type of types) {
    const candidate = history.latestOfType(sessionId, type, { beforeTurn });
    if (candidate && (!chosen || candidate.turn > chosen.turn)) chosen = candidate;
  }
  return chosen;
}

function selectHistoryFrame(history, sessionId, frontier, historyPolicy, number) {
  if (!historyPolicy || !frontier) return frontier;
  if (frontier.wires.some(({ type }) => historyPolicy.barrierTypes.includes(type))) return null;
  if (frontier.wires.some(({ type }) => historyPolicy.carryTypes.includes(type))) return frontier;
  const boundary = latestTypedFrame(history, sessionId, historyPolicy.barrierTypes, number);
  const selected = latestTypedFrame(history, sessionId, historyPolicy.carryTypes, number);
  return selected && (!boundary || selected.turn > boundary.turn) ? selected : null;
}

function readHistoryPolicy(validator, program) {
  const wires = parseSop(read('preferences/defaults/session-history.sop'));
  validate(validator, wires);
  if (wires.length !== 1 || wires[0].type !== 'session.history_policy') throw new Error('Invalid session history policy');
  const carryTypes = attrValues(wires[0], 'carry_type');
  const barrierTypes = attrValues(wires[0], 'barrier_type');
  const declared = new Set(program.flatMap(({ stage }) => [...stage.carryTypes]));
  const types = [...carryTypes, ...barrierTypes];
  if (!carryTypes.length || new Set(types).size !== types.length || types.some(type => !declared.has(type))) {
    throw new Error('Invalid session history policy carry type');
  }
  return { carryTypes, barrierTypes };
}

function sameFile(a, b) {
  const path = value => resolve(value instanceof URL ? fileURLToPath(value) : value);
  if (path(a) === path(b)) return true;
  if (!existsSync(a) || !existsSync(b)) return false;
  const left = statSync(a);
  const right = statSync(b);
  return left.dev === right.dev && left.ino === right.ino;
}

export function createWireSession({ validator, program, reader, strategies, history, sessionId, historyPolicy }) {
  const carryTypes = new Set(program.flatMap(({ stage }) => [...stage.carryTypes]));
  let frame = [];
  let nextNumber = 1;
  let queue = Promise.resolve();

  async function runTurn(text, { captureStages, captureOutputTypes, syntaxSopOverride }) {
    const frontier = history ? history.latest(sessionId) : null;
    const number = history ? (frontier?.turn ?? 0) + 1 : nextNumber;
    const selected = history ? selectHistoryFrame(history, sessionId, frontier, historyPolicy, number) : null;
    const carried = history ? selected?.wires ?? [] : frame;
    if (selected) {
      if (!Number.isSafeInteger(selected.turn) || selected.turn < 1 || selected.turn >= number
        || carried.some(wire => !carryTypes.has(wire.type) || !wire.id.startsWith('carry.' + selected.turn + '.'))) {
        throw new Error('Invalid historical frame');
      }
      validate(validator, carried);
    }
    const parsed = syntaxSopOverride === undefined ? await reader.parse(text) : { sop: syntaxSopOverride };
    const syntax = parseSop(parsed.sop || '');
    if (syntax.some((wire) => !wire.type.startsWith('syntax.'))) throw new Error('Non-syntax input from reader');
    validate(validator, syntax);
    const initial = new Circuit();
    const context = initial.makeWire('turn.context', 'turn.context', { number });
    const input = initial.makeWire('turn.input', 'turn.input', { text }, { text: 'string' });
    let wires = [...syntax, input, context, ...carried];
    if (selected && selected.turn < number - 1) {
      const view = initial.makeWire('session.history_view', 'session.history_view', {
        source_turn: selected.turn, current_turn: number, input: carried.map(wire => wire.id),
      }, { input: 'ref' });
      validate(validator, [view], carried);
      wires.push(view);
    }
    if (parsed.admission !== undefined) {
      const admitted = verifySourceEnvelope(text, parsed.admission);
      if (!admitted) {
        throw new Error('Recorded source envelope does not match this input and admission policy');
      }
      wires.push(initial.makeWire('turn.passage', 'turn.passage', {
        turn: input.id, boundary: admitted.boundary, directive_end: admitted.directiveEnd,
        ...(admitted.markerStart !== undefined && { marker_start: admitted.markerStart, marker_end: admitted.markerEnd }),
        start: admitted.passageStart, end: admitted.passageEnd, text: text.slice(admitted.passageStart, admitted.passageEnd),
      }, { turn: 'ref', boundary: 'string', text: 'string' }));
    }
    const directive = parsed.admission ? text.slice(0, parsed.admission.directiveEnd) : text;
    wires.push(...lexicalSpans(input.id, directive, parsed.sop));
    if (new Set(wires.map(({ id }) => id)).size !== wires.length) throw new Error('Duplicate turn input address');
    const exports = new Map();
    const traces = [];
    for (const { stage, registry, defaults, limits, fingerprint } of program) {
      const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
      const input = mergeWireDefaults(wires, defaults);
      const options = { schemas, ...limits };
      const execution = strategies ? strategies.execute({ input, stage, registry, options })
        : executeWireStage(input, stage, registry, options);
      traces.push({ name: stage.name,
        ...(strategies && { library: strategies.owner(stage.name), strategy: strategies.strategy(stage.name).id }),
        status: execution.status, program: fingerprint, world: stage.ruleWorld,
        worlds: [...stage.ruleWorlds, ...stage.bindingWorlds], preferences: stage.preferenceWorld,
        interface: stage.interfaceName, outputCount: execution.outputs.length, optionalOutput: stage.optionalOutput,
        ...(captureOutputTypes && { outputTypes: [...new Set(execution.outputs.map(({ type }) => type))].sort() }),
        ...(captureStages && { input: formatSop(execution.initial), output: formatSop(execution.outputs),
          diagnostics: formatSop(execution.diagnosticWires), waves: execution.waves }) });
      if (execution.status !== 'quiescent') throw new Error(`Interrupted stage ${stage.name}: ${execution.status}`);
      if (stage.carryTypes.size) {
        for (const wire of execution.outputs) {
          if (stage.carryTypes.has(wire.type)) exports.set(wire.id, wire);
        }
      }
      wires = execution.wires;
    }
    const circuit = new Circuit(wires);
    const replies = circuit.byType('chat.reply');
    if (replies.length !== 1) throw new Error('Expected a single CNL reply');
    const result = {
      reply: attrFirst(replies[0], 'text'), circuit, stages: traces,
      ...(captureStages && { text, syntax: formatSop(syntax) }),
      meta: { status: attrFirst(replies[0], 'result'), reader: reader.name,
        nluStatus: parsed.status ?? (syntax.length ? 'ok' : 'no-match'),
        candidates: parsed.candidateCount ?? parsed.candidates?.length ?? Number(syntax.length > 0), wireStages: traces },
    };
    const exported = sessionFrame(exports, number, validator);
    if (history) history.append(sessionId, number, exported);
    else {
      frame = exported;
      nextNumber++;
    }
    return result;
  }

  return {
    turn(text, { captureStages = false, captureOutputTypes = false, syntaxSopOverride } = {}) {
      const result = queue.then(() => runTurn(text, { captureStages, captureOutputTypes, syntaxSopOverride }));
      queue = result.then(() => undefined, () => undefined);
      return result;
    },
  };
}

export async function createSynthesizer({ storage = 'sqlite', sqlitePath = existsSync(file('data/browser.sqlite')) ? file('data/browser.sqlite') : file('data/knowledge.sqlite'),
  records, edges, aliases, nluReader, nluStrategy = 'brainvss', strategy = 'wire', stageStrategies = {}, historyPath } = {}) {
  if (strategy !== 'wire') throw new Error(`Unknown strategy ${strategy}`);
  if (historyPath !== undefined && (typeof historyPath !== 'string' || !historyPath.trim() || historyPath === ':memory:')) {
    throw new Error('History database requires a filesystem path');
  }
  if (historyPath !== undefined && storage === 'sqlite' && sameFile(historyPath, sqlitePath)) {
    throw new Error('Conversation history requires a separate database from the knowledge store');
  }
  const store = storage === 'sqlite' && !existsSync(sqlitePath) ? null : openKnowledgeStore({ storage, path: sqlitePath, records, edges, aliases });
  let reader;
  let history;
  try {
    const { validator, program, strategies } = compileWireProgram(store, undefined, { stageStrategies });
    const historyPolicy = readHistoryPolicy(validator, program);
    history = openConversationHistory(historyPath === undefined ? { storage: 'memory' }
      : { storage: 'sqlite', path: historyPath });
    reader = nluReader ?? await createNluReader({ strategy: nluStrategy });
    return {
      nluEngine: reader.name, schemaValidator: validator, strategy,
      validateCircuit: (c) => validator.validate(c, { strictUnknownTypes: true }),
      createSession({ sessionId } = {}) {
        if (sessionId !== undefined && (typeof sessionId !== 'string' || !sessionId.trim() || sessionId.includes('\0'))) {
          throw new Error('Session ID must be a nonempty string');
        }
        return createWireSession({
          validator, program, reader, strategies, historyPolicy,
          history: sessionId === undefined ? openConversationHistory({ storage: 'memory' }) : history,
          sessionId: sessionId ?? 'default',
        });
      },
      async close() {
        try { if (!nluReader) await reader.close(); }
        finally { try { history.close(); } finally { store?.close(); } }
      },
    };
  } catch (error) {
    try { history?.close(); } finally { store?.close(); }
    throw error;
  }
}
