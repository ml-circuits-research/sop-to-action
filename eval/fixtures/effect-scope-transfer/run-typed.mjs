import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { inspectEffects } from './effects.mjs';
import { inspectAuthority } from '../local-authority-transfer/authority.mjs';
import { unitsMatch, wordingMatches } from '../reshape-transfer/oracle.mjs';
import { fixtures } from './typed.mjs';

const runtime = resolve(process.argv[2] ?? '.');
const load = file => import(pathToFileURL(resolve(runtime, 'src', file)).href);
const { parseSop, attrFirst, attrValues, formatSop, writeVal } = await load('core/sop.mjs');
const { lexicalSpans } = await load('nlu/lexical-spans.mjs');
const { executeWireStage } = await load('core/wire-stages.mjs');
const { openKnowledgeStore } = await load('knowledge-pack/store.mjs');
const { compileWireProgram } = await load('runtime/program.mjs');
const contextModule = 'core/wire-context.mjs';
const mergeDefaults = existsSync(resolve(runtime, 'src', contextModule))
  ? (await load(contextModule)).mergeWireDefaults
  : (input, defaults) => [...input, ...defaults];
const store = openKnowledgeStore({ storage: 'memory' });
const { validator, program } = compileWireProgram(store);
const stages = new Map(program.map(compiled => [compiled.stage.name, compiled]));

function runStage(name, wires, filterDefaults = defaults => defaults) {
  const { stage, registry, defaults, limits } = stages.get(name);
  const schema = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
  const input = mergeDefaults(wires, filterDefaults(defaults));
  const execution = executeWireStage(input, stage, registry, { ...limits, schemas: schema });
  if (execution.status !== 'quiescent') throw new Error('Unsettled stage ' + name);
  return execution;
}

function inputFor(row) {
  const [text] = row.turns;
  const start = text.length - row.source.length;
  const header = text.slice(0, start - 2);
  const context = [
    '@turn turn.input text=' + JSON.stringify(text),
    '@passage turn.passage turn=$turn boundary="nlu.envelope.' + row.purpose + '" directive_end='
      + header.length + ' start=' + start + ' end=' + text.length + ' text=' + JSON.stringify(row.source),
    row.syntax,
    formatSop(lexicalSpans('turn', header, row.syntax)),
  ];
  return parseSop(context.join('\n'));
}

function checkAdversarial(planning, refine, tool, effects) {
  if (effects.requirements.length !== 1 || effects.selections.length !== 1) return null;
  const [{ id: requirementId, source }] = effects.requirements;
  const [{ id: stepId, goal }] = effects.selections;
  const withoutAttrs = (wire, ...names) => ({
    ...wire, attrs: Object.fromEntries(Object.entries(wire.attrs).filter(([name]) => !names.includes(name))),
  });
  const alternateSource = { ...planning.wires.find(wire => wire.id === source), id: 'other_effect_passage' };
  const changedSource = planning.wires.map(wire => wire.id === requirementId
    ? { ...wire, attrs: { ...wire.attrs, source: [writeVal(alternateSource.id, 'ref')] } }
    : wire);
  const withoutCapability = defaults => defaults.map(wire => wire.type === 'plan.reshape_method'
    ? withoutAttrs(wire, 'effect_property', 'effect_equivalence') : wire);
  const removeStepProof = refine.wires.map(wire => wire.id === stepId ? withoutAttrs(wire, 'effect_proof') : wire);
  const sourceMismatch = runStage('plan_refinement', [...changedSource, alternateSource]);
  const capabilityMismatch = runStage('plan_refinement', planning.wires, withoutCapability);
  const absentProof = runStage('plan_to_tool', removeStepProof);
  const firstUnit = tool.outputs.find(wire => wire.type === 'tool.reshape_unit');
  const verification = stages.has('effect_verification') && firstUnit && runStage('effect_verification', tool.wires.map(wire =>
    wire.id === firstUnit.id ? {
      ...wire, attrs: { ...wire.attrs, source_start: [String(Number(attrFirst(wire, 'source_start')) + 1)] },
    } : wire));
  const changedMap = verification && verification.outputs.find(wire => wire.type === 'tool.span_map_result');
  const changedReply = verification && runStage('result_to_reply', verification.wires);
  const changedResultId = attrFirst(changedMap, 'result');
  const renders = changedReply && changedReply.outputs.filter(wire => wire.type === 'cnl.render').map(wire => {
    const input = attrValues(wire, 'input');
    const template = changedReply.wires.find(item => item.type === 'cnl.template' && input.includes(item.id));
    return { input, templateStatus: attrFirst(template, 'status') };
  });
  const corruptedMapBlocked = changedMap?.type === 'tool.span_map_result' && attrFirst(changedMap, 'status') === 'invalid'
    && !renders.some(render => render.input.includes(changedResultId) && render.templateStatus === 'reshape_found');
  return {
    goal,
    disagreedSourceBlocked: !sourceMismatch.outputs.some(wire => wire.type === 'plan.reshape_step'),
    missingCapabilityBlocked: !capabilityMismatch.outputs.some(wire => wire.type === 'plan.reshape_step'),
    missingProofBlocked: !absentProof.outputs.some(wire => wire.type === 'tool.reshape'),
    corruptedMapBlocked,
    corruptedMapStatus: attrFirst(changedMap, 'status'),
    corruptedMapOutputs: verification && verification.outputs.map(wire => ({
      type: wire.type, status: attrFirst(wire, 'status'),
    })),
    corruptedMapRenders: renders,
  };
}

function evaluate(row) {
  const semantics = runStage('syntax_to_semantics', inputFor(row));
  const planning = runStage('syntax_to_plan', semantics.wires);
  const refine = runStage('plan_refinement', planning.wires);
  const lowering = runStage('plan_to_tool', refine.wires);
  const tool = runStage('tool_execution', lowering.wires);
  const outcome = tool.outputs.find(wire => wire.type === 'tool.reshape_result');
  const value = attrFirst(outcome, 'value');
  const receipt = tool.wires.find(wire => wire.type === 'exec.receipt'
    && attrFirst(wire, 'scope') === 'tool_execution' && attrValues(wire, 'writes').includes(outcome?.id));
  const byId = new Map(tool.wires.map(wire => [wire.id, wire]));
  const exactToolEffect = Boolean(outcome && receipt && attrFirst(outcome, 'status') === 'reshape_found'
    && attrFirst(outcome, 'source') === 'passage' && wordingMatches({ ...row, count: row.units.length }, value)
    && unitsMatch(row, { get: id => byId.get(id) }, outcome, byId.get('passage'), value, attrValues(receipt, 'writes')));
  const verification = stages.has('effect_verification') ? runStage('effect_verification', tool.wires) : tool;
  const reply = runStage('result_to_reply', verification.wires);
  const effects = inspectEffects(reply.wires, { attrFirst, attrValues });
  const authority = inspectAuthority(row, planning.wires, { attrFirst, attrValues });
  const goals = planning.outputs.filter(wire => /^plan\.(?:extract|edit|reshape)_goal$/u.test(wire.type)).map(wire => ({
    type: wire.type,
    source: attrFirst(wire, 'passage') ?? attrFirst(wire, 'source'),
    count: attrFirst(wire, 'limit') ?? attrFirst(wire, 'count') ?? null,
  }));
  const local = authority.exactLocal && authority.directives[0].pending.length > 0;
  const absent = authority.directives.length === 0;
  const actualAuthority = authority.closedAuthority ? 'closed' : local ? 'pending' : absent ? 'absent' : 'unverified';
  const expectedGoals = row.reason ? [] : [{
    type: 'plan.' + (row.mode === 'bullets' ? 'reshape' : row.mode) + '_goal',
    source: 'passage',
    count: row.mode === 'bullets' ? String(row.units.length) : row.mode === 'extract' ? String(row.payload.length) : null,
  }];
  const goalMatches = JSON.stringify(goals) === JSON.stringify(expectedGoals);
  const expectedPolarity = { positive: 'retain', negative: 'prevent_change' }[row.expected.polarity];
  const boundEffect = effects.requirements.some(effect => effect.exactBinding && effect.source === 'passage'
    && effect.origin === row.expected.preservation && effect.content === 'words' && effect.polarity === expectedPolarity);
  const wantedResiduals = row.expected.residual;
  const residualExpectationMet = wantedResiduals
    ? wantedResiduals.every(id => authority.residuals.some(residual => residual.node === id))
    : undefined;
  return {
    id: row.id, expected: row.expected, residualExpectationMet, actualAuthority, ...authority, goals, goalMatches, effects, boundEffect, exactToolEffect,
    adversarial: checkAdversarial(planning, refine, tool, effects),
    refined: refine.outputs.map(wire => wire.type),
    lowered: lowering.outputs.map(wire => wire.type),
    tool: tool.outputs.map(wire => wire.type),
  };
}

try {
  const results = fixtures.map(evaluate);
  console.log(JSON.stringify({ results }, null, 2));
} finally {
  store.close();
}
