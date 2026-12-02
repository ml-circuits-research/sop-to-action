import assert from 'node:assert/strict';
import test from 'node:test';
import { semanticReferenceCases } from '../eval/stages/semantic-reference-cases.mjs';
import { parseSop } from '../src/core/sop.mjs';
import { compileWireProgram } from '../src/runtime/program.mjs';

test('a saved semantic reference must include its grammatical site', () => {
  const { validator } = compileWireProgram(null, 'syntax_to_plan');
  const fixture = semanticReferenceCases.find(({ id }) => id.endsWith('/resolved-possessor-fills-only-owner'));
  const input = parseSop(fixture.input);
  const check = () => validator.validate(input, { strictUnknownTypes: true });
  assert.deepEqual(check().violations, []);

  const reference = input.find(({ type }) => type === 'sem.reference');
  delete reference.attrs.site;
  assert.deepEqual(check().violations, [
    { kind: 'open-key', id: 'ref', type: 'sem.reference', key: 'site' },
  ]);
});
