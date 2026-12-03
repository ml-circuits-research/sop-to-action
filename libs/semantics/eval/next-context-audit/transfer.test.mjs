import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attrFirst as field, parseSop } from '../../../kernel/src/sop.mjs';
import { loadGraphRules, runGraphProgram } from '../../../kernel/src/graph-rules.mjs';
import { interpretSemanticGoals } from '../../src/index.mjs';

const executable = loadGraphRules(new URL('./context-site.sop', import.meta.url));
const clauses = `
@ask syntax.clause form=imperative verb="speak"
@reference syntax.nominal head="Zev"
@related syntax.relation from=$ask to=$reference marker="toward"
@current dialogue.current position=2 speaker=user
`;
const declarations = parseSop(`
@custom.ref sem.participant_reference_form head=zev surface=Zev
@custom.port audit.context_site_policy marker="toward"
`);
const priorFrames = [{ id: 'earlier', position: 1, speaker: 'assistant',
  syntax: parseSop('@c syntax.clause form=declarative verb="waited" subject=$person\n@person syntax.nominal head="Maren"') }];
const candidates = (text, policies = declarations) => {
  const typed = interpretSemanticGoals(parseSop(text), { priorFrames });
  assert.ok(typed.roots.length);
  assert.equal(typed.participantSites.length, 0);
  return runGraphProgram([...typed.circuit.wires, ...policies], executable).firings.flatMap(f => f.produced);
};

test('typed port and reference declarations transfer to an unseen marked reference and require both declarations', () => {
  const [candidate] = candidates(clauses);
  assert.equal(field(candidate, 'relation'), 'related');
  assert.equal(field(candidate, 'nominal'), 'reference');
  assert.equal(field(candidate, 'policy'), 'custom.port');
  assert.equal(field(candidate, 'form'), 'custom.ref');
  assert.deepEqual(candidates(clauses, declarations.slice(0, 1)), []);
  assert.deepEqual(candidates(clauses, declarations.slice(1)), []);
});

test('shared, ambiguous, and sibling-only paths cannot produce a goal-owned port witness', () => {
  assert.deepEqual(candidates(clauses.replace('marker="toward"', 'marker="toward" attachment=ambiguous')), []);
  assert.deepEqual(candidates(clauses + '\n@shared syntax.clause form=declarative verb="waited" subject=$reference'), []);
  assert.deepEqual(candidates(clauses.replace('from=$ask', 'from=$sibling')
    + '\n@sibling syntax.clause form=declarative verb="waited"'), []);
});
