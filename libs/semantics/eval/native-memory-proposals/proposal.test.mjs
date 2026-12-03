import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSop, attrValues } from '../../../kernel/src/sop.mjs';
import { proposeMemory } from './proposal.mjs';

const namespace = 'http://www.wikidata.org/entity/';
function perform({ subject = 'known', complement = 'generic', verb = true, extraSubject = '', extraSyntax = '', additional = '', arm = 'all_ports', aliases = {} } = {}) {
  const signals = parseSop(`
@out sem.interpretation_outcome turn=$turn status=goal_hypotheses goal=$goal syntax=$q syntax=$known syntax=$generic syntax=$wh syntax=$whDependent syntax=$pronoun ${extraSyntax}
@goal sem.request_goal turn=$turn clause=$q candidate=$candidate
@candidate sem.syntax_goal_candidate turn=$turn clause=$q form=interrogative
@q syntax.clause form=interrogative ${verb ? 'verb="supports"' : ''} ${subject ? 'subject=$'+subject : ''} ${complement ? 'complement=$'+complement : ''} ${extraSubject}
@known syntax.nominal head="Paris"
@generic syntax.nominal head="capital" dependent="the"
@wh syntax.nominal head="What"
@whDependent syntax.nominal head="country" dependent="Which"
@pronoun syntax.nominal head="It"
${additional}
`);
  const queries = [];
  const result = proposeMemory(signals, { resolve(key, limit, prefix, scope) {
    assert.deepEqual([limit, prefix, scope], [3, namespace, 'prefix']);
    queries.push(key);
    return (aliases[key] ?? []).map(value => namespace + value);
  } }, arm);
  return { queries: queries.sort(), ...result };
}

test('conservative casing cue and broad generic homonyms are suggestions only', () => {
  const aliases = { paris: ['Q1'], capital: ['Q2', 'Q3'] };
  assert.deepEqual(perform({ arm: 'conservative', aliases }).queries, ['paris']);
  const broad = perform({ aliases });
  assert.deepEqual(broad.queries, ['capital', 'paris']);
  assert.deepEqual(Object.fromEntries(broad.calls.map(call => [call.key, call.status])), { paris: 'unique', capital: 'tied' });
  assert.equal(broad.proposals.filter(wire => attrValues(wire, 'alias').length === 2).length, 1);
});

test('wh forms and unresolved pronouns cannot supply a key', () => {
  for (const subject of ['wh', 'whDependent', 'pronoun']) {
    assert.deepEqual(perform({ subject, complement: '' }).queries, []);
  }
});

test('wrong sibling, moved/detached, shared, and qualified ports cannot supply a key', () => {
  assert.deepEqual(perform({ subject: '', complement: '', additional: '@other syntax.clause form=declarative subject=$known' }).queries, []);
  assert.deepEqual(perform({ complement: '', additional: '@other syntax.clause form=declarative subject=$known' }).queries, []);
  assert.deepEqual(perform({ subject: '', complement: '', additional: '@topic syntax.relation kind=topic from=$q to=$known' }).queries, []);
  assert.deepEqual(perform({ complement: '', additional: '@qualifier syntax.relation kind=possessive from=$known to=$generic' }).queries, []);
  assert.deepEqual(perform({ complement: 'known' }).queries, []);
});

test('incomplete predicate makes no request; label overflow returns no truncated choices', () => {
  assert.deepEqual(perform({ verb: false }).queries, []);
  const result = perform({ aliases: { paris: ['Q1', 'Q2', 'Q3'] } });
  assert.deepEqual(Object.fromEntries(result.calls.map(call => [call.key, call.status])), { paris: 'label_budget', capital: 'empty' });
  assert.ok(result.proposals.every(wire => attrValues(wire, 'alias').length === 0));
});

test('more than two candidates on one goal abstains before lookup', () => {
  const result = perform({ extraSubject: 'subject=$third', extraSyntax: 'syntax=$third', additional: '@third syntax.nominal head="Rome"' });
  assert.equal(result.candidatePorts.length, 3);
  assert.equal(result.overBudget.length, 1);
  assert.deepEqual(result.queries, []);
});
