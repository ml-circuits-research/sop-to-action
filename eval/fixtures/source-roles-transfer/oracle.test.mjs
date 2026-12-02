import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { parseSop } from '../../../src/core/sop.mjs';
import { inspect } from './oracle.mjs';

test('a correct extract earns credit only with its own exact sentence budget', () => {
  const reply = 'The office closes at 17:00.';
  const source = reply + ' A bell is nearby.';
  const prefix = 'Summarize the following note in exactly one sentence:\n';
  const prompt = prefix + source;
  const row = { id: 'fixture', family: 'summary', origin: 'authored',
    budget: 1, source, turns: [prompt], expected: [reply] };
  const trace = `
    @turn turn.input text=${JSON.stringify(prompt)}
    @source turn.passage turn=$turn start=${prefix.length} end=${prompt.length} text=${JSON.stringify(source)}
    @selection tool.extract_selection passage=$source mode=exact limit=1
    @activation tool.join_extract input=$selection
    @effect tool.extract_result value=${JSON.stringify(reply)} selection=$selection
    @receipt.activation exec.receipt activation=activation operation=tool.join_extract scope=tool_execution writes=effect
    @render cnl.render input=$effect input=$template
    @reply chat.reply text=${JSON.stringify(reply)} source=$effect template=$template result=extract_found
    @receipt.render exec.receipt activation=render operation=cnl.render scope=realization writes=reply
  `;
  const evaluate = text => inspect(row, { circuit: new Circuit(parseSop(text)), reply,
    meta: { nluStatus: 'ok', status: 'extract_found' } });
  assert.equal(evaluate(trace).complete, true);
  assert.equal(evaluate(trace.replace('limit=1', 'limit=2')).complete, false);
  assert.equal(evaluate(trace.replace('mode=exact', 'mode=max')).complete, false);
  assert.equal(evaluate(trace.replace('passage=$source', '')).complete, false);
});
