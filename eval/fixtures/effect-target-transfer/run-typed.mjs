import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { inspectTargets } from './target.mjs';
import { inspectEffects } from '../effect-scope-transfer/effects.mjs';
import { inspectAuthority } from '../local-authority-transfer/authority.mjs';
import { unitsMatch, wordingMatches } from '../reshape-transfer/oracle.mjs';
import { fixtures } from './typed.mjs';

const runtime = resolve(process.argv[2] ?? '.');
const load = file => import(pathToFileURL(resolve(runtime, 'src', file)).href);
const { parseSop, attrFirst, attrValues, formatSop } = await load('core/sop.mjs');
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
  const ownership = inspectTargets(row, reply.wires, effects, authority, { attrFirst, attrValues });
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
  const expectedPolarity = row.expected.polarity;
  const boundEffect = effects.requirements.some(effect => effect.exactBinding && effect.source === 'passage'
    && effect.origin === 'preserve' && effect.content === 'words' && effect.polarity === expectedPolarity);
  const wantedResiduals = row.expected.remaining;
  const residualExpectationMet = wantedResiduals
    ? wantedResiduals.every(id => authority.residuals.some(residual => residual.node === id))
    : undefined;
  return {
    id: row.id, expected: row.expected, residualExpectationMet, actualAuthority, ...authority, goals, goalMatches, effects, ownership, boundEffect, exactToolEffect,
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
