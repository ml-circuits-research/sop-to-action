import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { compileWireProgram, createWireSession } from '../../../src/runtime/program.mjs';
if (process.argv.length !== 3) throw Error('Usage: node eval/fixtures/literal-owner-transfer/index-differential.mjs BASELINE_RUNTIME');
const old = await import(pathToFileURL(resolve(process.argv[2], 'src/core/graph-rules.mjs')).href);

const program = baseline => {
  const compiled = compileWireProgram(null);
  if (baseline) for (const part of compiled.program) if (part.stage.interfaceName === 'graph_rewrite') {
    const source = part.stage.ruleWorlds.map(world => readFileSync('knowledge/stages/' + world, 'utf8')).join('\n');
    part.registry.set(part.stage.entry, old.graphRulePrimitive(old.parseGraphRules(source), {maxFirings: part.limits.maxFirings}));
  }
  return compiled;
};
const cases = [
  ['Subtract 17 from 52.', '@a syntax.clause form=imperative verb="Subtract" complement=$x\n@x syntax.nominal head="17"\n@e syntax.relation from=$a to=$y marker="from"\n@y syntax.nominal head="52"'],
  ['Count “x” in “x x”.', '@a syntax.clause form=imperative verb="Count" complement=$x\n@x syntax.nominal head="x"\n@e syntax.relation from=$a to=$y marker="in"\n@y syntax.nominal head="x x"'],
  ['Repeat “piece0 piece1 piece2 piece3 piece4 piece5 piece6 piece7”.', '@a syntax.clause form=imperative verb="Repeat" complement=$p0\n'+Array.from({length:8},(_,i)=>'@p'+i+' syntax.nominal head="piece'+i+'"').join('\n')],
  ['What is 13 plus 29? Reply with the result only.', '@a syntax.clause form=interrogative verb="is" subject=$w complement=$x\n@w syntax.nominal head="What"\n@x syntax.nominal head="13 plus 29"\n@b syntax.clause form=imperative verb="Reply" modifier="only"\n@e syntax.relation from=$b to=$r marker="with"\n@r syntax.nominal head="result" dependent="the"'],
];
const results = [];
for (const [text, syntaxSopOverride] of cases) {
  const arms = [];
  for (const baseline of [true, false]) {
    const start = performance.now();
    const turn = await createWireSession({...program(baseline), reader:{name:'differential'}}).turn(text,{syntaxSopOverride,captureStages:true});
    arms.push({turn,ms:performance.now()-start});
  }
  assert.deepEqual(arms[1].turn.reply, arms[0].turn.reply);
  assert.deepEqual(arms[1].turn.circuit.wires, arms[0].turn.circuit.wires);
  assert.deepEqual(arms[1].turn.stages, arms[0].turn.stages);
  results.push({text,baselineMs:arms[0].ms,indexedMs:arms[1].ms,exactCircuitAndTrace:true});
}
console.log(JSON.stringify(results));
