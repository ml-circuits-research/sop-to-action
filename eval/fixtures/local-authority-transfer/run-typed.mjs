import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { inspectAuthority } from './authority.mjs';
import { fixtures } from './typed.mjs';

const args = process.argv.slice(2);
const compatibleDelivery = args.includes('--compatible-delivery');
const positional = args.filter(arg => arg !== '--compatible-delivery');
const runtime = resolve(positional[0] ?? '.');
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
const relevantStages = ['syntax_to_semantics', 'syntax_to_plan'].map(name => program.find(({ stage }) => stage.name === name));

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
  let wires = inputFor(row);
  const runs = [];
  for (const { stage, registry, defaults, limits } of relevantStages) {
    const input = mergeDefaults(wires, defaults);
    const schema = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
    const execution = executeWireStage(input, stage, registry, { ...limits, schemas: schema });
    if (execution.status !== 'quiescent') throw new Error('Unsettled ' + row.id + ' ' + stage.name);
    wires = execution.wires;
    runs.push(execution);
  }
  const planning = runs[1];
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
  return { id: row.id, expectedAuthority: row.expectedAuthority, actualAuthority,
    authorityMatches: actualAuthority === row.expectedAuthority, ...authority, goals, goalMatches };
}

try {
  const results = fixtures.map(row =>
    evaluate(compatibleDelivery && row.reason === 'locally-compatible-coordination' ? { ...row, reason: undefined } : row));
  console.log(JSON.stringify({ results }, null, 2));
} finally {
  store.close();
}
