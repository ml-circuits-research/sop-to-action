import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { attrFirst, formatSop, parseSop, writeVal } from '../../../kernel/src/sop.mjs';
import { executeWireStage } from '../../../kernel/src/wire-stages.mjs';
import { mergeWireDefaults } from '../../../kernel/src/wire-context.mjs';
import { referenceRankingStrategies } from '../../src/strategies/reference-ranking.mjs';
import { compileWireProgram } from '../../../../src/runtime/program.mjs';
import { lexicalSpans } from '../../../../src/nlu/lexical-spans.mjs';

const inputs = readFileSync(new URL('../../eval/context-reference-transfer/inputs.json', import.meta.url), 'utf8');
const digest = createHash('sha256').update(inputs).digest('hex');
assert.equal(digest, 'b89f38606ee007e31debd78d1ca3339ed8e69edff3b13355bbee26b64e421855');
const batch = JSON.parse(inputs);
const { validator, program: [{ stage, registry, limits, defaults }] } = compileWireProgram(null, 'syntax_to_semantics', {
  stageStrategies: referenceRankingStrategies,
});
const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
const preposition = 'new-prepositional-mixed-competition';
const possessive = 'reordered-focus-competition';
const crate = 'reversed-precedence';
const scenarios = [
  ['crane-capital', preposition],
  ['crane-currency', preposition, 'currency'],
  ['crane-language', preposition, 'official language'],
  ['crane-motto', preposition, 'motto'],
  ['possessive-capital', possessive, 'capital', 'Sweden'],
  ['possessive-currency', possessive, 'currency', 'Sweden'],
  ['possessive-spain', possessive],
  ['crate-lid', crate],
];
const extraTypes = new Set(['sem.candidate_set', 'sem.candidate_license', 'sem.antecedent_anchor', 'ground.session_member_available']);
const results = scenarios.map(([id, origin, replacement, topic]) => {
  const { input } = batch.find(row => row.id === origin);
  const wires = parseSop(input);
  const lookup = (id) => wires.find(wire => wire.id === id);
  const set = (id, key, value, kind = 'string') => { lookup(id).attrs[key] = [writeVal(value, kind)]; };
  if (replacement) {
    const text = attrFirst(lookup('turn'), 'text').replace('capital', replacement);
    set('turn', 'text', text);
    set('property', 'head', replacement);
    if (origin === preposition) {
      const start = text.lastIndexOf('it?');
      set('span', 'start', start, 'atom');
      set('span', 'end', start + 2, 'atom');
      const shift = replacement.split(' ').length - 1;
      for (const key of ['first', 'last']) set('span', key, 8 + shift, 'atom');
    }
  }
  if (topic) set('competing', 'entity', topic);
  // The original cards preserve mention and antecedent spans. Supplement the
  // frozen projection with the reader's alignment for the remaining ports.
  const syntax = formatSop(wires.filter(wire => wire.type.startsWith('syntax.')));
  const text = attrFirst(lookup('turn'), 'text');
  const spanKey = wire => ['source', 'field', 'occurrence']
    .map(name => attrFirst(wire, name)).join(':');
  const held = new Set(wires.filter(wire => wire.type === 'turn.lexical_span').map(spanKey));
  const aligned = lexicalSpans('turn', text, syntax).filter(wire => !held.has(spanKey(wire)));
  wires.push(...aligned.map(wire => spanKey(wire) === 'property:head:1'
    ? { ...wire, id: 'property.head' }
    : wire));
  const result = executeWireStage(mergeWireDefaults(wires, defaults), stage, registry, { ...limits, schemas });
  assert.equal(result.status, 'quiescent');
  const saved = [...wires, ...result.wires.filter(wire => extraTypes.has(wire.type)), ...result.outputs];
  const circuit = formatSop([...new Map(saved.map(wire => [wire.id, wire])).values()]);
  return { id, origin, replacement, topic, circuit };
});
console.log(JSON.stringify({ sourceDigest: digest, cases: results }, null, 2));
