import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { controlled } from '../../../eval/fixtures/qualified-objects/controlled.mjs';
import { inspect } from '../../../eval/fixtures/qualified-objects/oracle.mjs';
import { attrFirst, formatSop, parseSop } from '../../kernel/src/sop.mjs';
import { createSynthesizer } from '../../../src/index.mjs';

test('qualified delivery credit depends on the ordered spans and the original grammatical context', async t => {
  const gold = JSON.parse(readFileSync(new URL('../../../eval/fixtures/qualified-objects/panel.json', import.meta.url)))
    .find(row => row.id === 'letter-of-source');
  const app = await createSynthesizer({ storage: 'memory', records: [], nluReader: { name: 'controlled' } });
  t.after(() => app.close());
  const { circuit, reply, stages, meta } = await app.createSession().turn(gold.text, {
    syntaxSopOverride: controlled.get(gold.id), captureStages: true,
  });
  const record = { wires: circuit.activeWires(), stages, reply, status: meta.status, nluStatus: meta.nluStatus };
  assert.equal(inspect(gold, record).execution, true);

  for (const key of ['governor', 'role', 'policy', 'span']) {
    const mutatedStages = stages.map(stage => {
      if (stage.name !== 'syntax_to_semantics') return stage;
      const output = parseSop(stage.output);
      const phrase = output.find(wire => wire.type === 'sem.nominal_phrase' && attrFirst(wire, 'text') === gold.object);
      if (key === 'span') phrase.attrs.span.reverse();
      else phrase.attrs[key][0] = { governor: '$directive', role: 'subject', policy: '$missing' }[key];
      return { ...stage, output: formatSop(output) };
    });
    const score = inspect(gold, { ...record, stages: mutatedStages });
    assert.equal(score.exactSpan, true, key);
    assert.equal(score.contextProof, false, key);
    assert.equal(score.execution, false, key);
  }
});
