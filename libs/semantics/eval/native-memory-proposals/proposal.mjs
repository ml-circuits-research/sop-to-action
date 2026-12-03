import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Circuit } from '../../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../../kernel/src/graph-rules.mjs';
import { attrFirst as field, attrValues, parseSop } from '../../../kernel/src/sop.mjs';
import { normalizeLabel } from '../../../knowledge/src/index.mjs';

const world = name => new URL(name + '.sop', import.meta.url);
const catalog = parseSop(readFileSync(world('catalog'), 'utf8'));
const lexicon = parseSop(readFileSync(new URL('../../../../knowledge/stages/information-demands/catalog.sop', import.meta.url), 'utf8'))
  .filter(wire => wire.type === 'lex.information_form').map(wire => ({ ...wire, id: 'memory.' + wire.id }));
const admission = loadGraphRules(world('admission'));
const projection = loadGraphRules(world('projection'));
const wikidata = 'http://www.wikidata.org/entity/';
const perLabel = 2;
const keyBudget = 2;
export const arms = ['conservative', 'all_ports'];
const { makeWire } = new Circuit();

for (const policy of catalog.filter(wire => wire.type === 'experiment.memory_policy')) {
  assert.equal(field(policy, 'key_budget'), String(keyBudget));
}

const byType = (wires, type) => wires.filter(wire => wire.type === 'experiment.memory_' + type);

/** Exact unique or tied aliases are candidate keys, never facts. */
export function proposeMemory(input, store, arm) {
  assert.ok(arms.includes(arm));
  assert.equal(typeof store.resolve, 'function');
  assert.ok(input.every(wire => !wire.type.startsWith('experiment.') && !wire.type.startsWith('ground.memory_')
    && !wire.type.startsWith('plan.') && !wire.type.startsWith('tool.') && !wire.type.startsWith('kb.')
    && !['turn.lexical_span', 'turn.passage'].includes(wire.type)
    && !(wire.type === 'turn.input' && Object.hasOwn(wire.attrs, 'text'))), 'Expected typed A2-only input');
  const policy = catalog.filter(wire => wire.type !== 'experiment.memory_policy' || field(wire, 'arm') === arm);
  const planned = runGraphProgram([...input, ...policy, ...lexicon], admission, { addressScope: 'memory_proposal' }).wires;
  const questions = byType(planned, 'question');
  const candidatePorts = byType(planned, 'candidate');
  const directPorts = byType(planned, 'direct_port');
  const overBudget = byType(planned, 'goal_budget');
  const requests = byType(planned, 'request');
  const candidateById = new Map(candidatePorts.map(wire => [wire.id, wire]));
  const receipts = [];
  const calls = [];

  for (const question of questions) {
    const goal = field(question, 'goal');
    const eligible = candidatePorts.filter(wire => field(wire, 'goal') === goal);
    const budgeted = overBudget.some(wire => field(wire, 'goal') === goal);
    assert.equal(budgeted, eligible.length > keyBudget);
    assert.equal(requests.filter(wire => field(wire, 'goal') === goal).length, budgeted ? 0 : eligible.length);
  }
  for (const request of requests) {
    const candidate = candidateById.get(field(request, 'candidate'));
    const key = normalizeLabel(field(candidate, 'label'));
    assert.ok(key);
    // Fetch one sentinel to detect overflow. Publish no arbitrary subset.
    const terms = store.resolve(key, perLabel + 1, wikidata, 'prefix');
    assert.ok(Array.isArray(terms) && terms.length <= perLabel + 1 && new Set(terms).size === terms.length);
    assert.ok(terms.every(term => typeof term === 'string' && term.startsWith(wikidata) && term.length > wikidata.length));
    const status = terms.length > perLabel ? 'label_budget' : terms.length === 2 ? 'tied' : terms.length === 1 ? 'unique' : 'empty';
    calls.push({ key, goal: field(candidate, 'goal'), nominal: field(candidate, 'nominal'), slot: field(candidate, 'slot'), status });
    receipts.push(makeWire(request.id + '.receipt', 'experiment.memory_receipt', {
      request: request.id, status, alias: status === 'label_budget' ? [] : terms,
    }, { request: 'ref', alias: 'string' }));
  }

  const proposals = byType(runGraphProgram([...candidatePorts, ...requests, ...receipts], projection,
    { addressScope: 'memory_proposal_receipts' }).wires, 'proposal');
  assert.equal(proposals.length, receipts.length);
  for (const proposal of proposals) {
    const receipt = receipts.find(wire => wire.id === field(proposal, 'receipt'));
    assert.equal(field(receipt, 'status'), field(proposal, 'status'));
    assert.deepEqual(attrValues(receipt, 'alias'), attrValues(proposal, 'alias'));
  }
  return { questions, directPorts, candidatePorts, overBudget, requests, proposals, calls };
}
