import assert from 'node:assert/strict';
import test from 'node:test';
import { Circuit } from '../../../src/core/circuit.mjs';
import { parseSop } from '../../../src/core/sop.mjs';
import { sourceMatches, unitsMatch, wordingMatches } from './oracle.mjs';

test('duplicate accented units preserve both exact payload occurrences across CRLF', () => {
  const unit = 'Café 7.';
  const source = unit + '\r\n' + unit;
  const prefix = 'Format this:\r\n';
  const reply = '- ' + unit + '\n- ' + unit;
  const row = { mode: 'bullets', count: 2, units: [unit, unit], source, turns: [prefix + source] };
  const nextSource = prefix.length + unit.length + 2;
  const nextOutput = unit.length + 5;
  const trace = `
    @turn turn.input text=${JSON.stringify(prefix + source)}
    @passage turn.passage turn=$turn start=${prefix.length} end=${prefix.length + source.length} text=${JSON.stringify(source)}
    @result tool.reshape_result unit=$one unit=$two
    @one tool.reshape_unit source=$passage source_start=${prefix.length} source_end=${prefix.length + unit.length}
      output_start=2 output_end=${2 + unit.length} text=${JSON.stringify(unit)}
    @two tool.reshape_unit source=$passage source_start=${nextSource} source_end=${nextSource + unit.length}
      output_start=${nextOutput} output_end=${nextOutput + unit.length} text=${JSON.stringify(unit)}
  `;
  const grade = text => {
    const circuit = new Circuit(parseSop(text));
    const passage = circuit.get('passage');
    return sourceMatches(row, circuit, passage)
      && unitsMatch(row, circuit, circuit.get('result'), passage, reply, ['one', 'two']);
  };
  assert.equal(wordingMatches(row, reply), true);
  assert.equal(wordingMatches(row, '- ' + unit), false);
  assert.equal(wordingMatches(row, reply.replace('Café', 'Cafe')), false);
  assert.equal(grade(trace), true);
  assert.equal(grade(trace.replace('unit=$one unit=$two', 'unit=$one unit=$one')), false);
  assert.equal(grade(trace.replace('source_start=' + nextSource, 'source_start=' + prefix.length)), false);
});
