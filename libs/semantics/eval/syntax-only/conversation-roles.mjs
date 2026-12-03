import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { attrFirst as field, attrValues, formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { interpretSemanticGoals } from '../../src/interpret-goals.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';
import { measure } from './audit.mjs';

const catalog = parseSop(readFileSync(new URL('../../../../knowledge/stages/conversation-roles/catalog.sop', import.meta.url), 'utf8'));
const lexicon = new Map(catalog.filter(wire => wire.type === 'source.conversation_pronoun')
  .flatMap(wire => attrValues(wire, 'surface').map(value => [field(wire, 'slot') + '/' + value, wire])));
const other = { user: 'assistant', assistant: 'user' };

const counters = () => ({
  turns: 0, withRoles: 0, possessiveLinks: 0,
  nativeOccurrences: { firstSingular: 0, firstPlural: 0, second: 0 },
  nativeForms: { personal: 0, possessive_pronoun: 0, possessive_determiner: 0 },
  roles: { firstSingular: 0, firstPlural: 0, second: 0 },
  forms: { personal: 0, possessive_pronoun: 0, possessive_determiner: 0 },
  ports: { subject: 0, complement: 0, relation_object: 0 },
  statuses: { anchored_role: 0, open_group: 0, possible_addressee: 0 },
  clauseForms: { declarative: 0, imperative: 0, interrogative: 0, fragment: 0, nonfinite: 0 },
});
function category(wire) {
  return field(wire, 'person') === 'second' ? 'second' : field(wire, 'number') === 'singular' ? 'firstSingular' : 'firstPlural';
}

function occurrences(syntax) {
  return syntax.filter(wire => wire.type === 'syntax.nominal').flatMap(wire =>
    ['head', 'dependent'].flatMap(slot => attrValues(wire, slot).map(value => lexicon.get(slot + '/' + value)).filter(Boolean)));
}

function run(syntax, speaker, position) {
  const current = parseSop(`@eval.conversation dialogue.current speaker=${speaker} position=${position}`);
  const input = [...syntax, ...current];
  return { input, result: interpretSemanticGoals(input) };
}

function checkOwnedPort(role, originals) {
  const nominal = field(role, 'nominal');
  let owner = originals.get(field(role, 'owner'));
  const matrix = field(role, 'clause');
  const port = field(role, 'port');
  if (port === 'subject' || port === 'complement') {
    assert.equal(owner?.type, 'syntax.clause');
    assert.equal(owner.id, matrix);
    assert.ok(attrValues(owner, port).includes(nominal));
    return;
  }
  assert.equal(port, 'relation_object');
  assert.equal(field(owner, 'to'), nominal);
  const visited = new Set();
  while (owner?.type === 'syntax.relation') {
    assert.ok(!visited.has(owner.id));
    visited.add(owner.id);
    assert.equal(field(owner, 'attachment'), undefined);
    const origin = originals.get(field(owner, 'from'));
    if (origin?.type === 'syntax.clause') {
      assert.equal(origin.id, matrix);
      return;
    }
    assert.equal(origin?.type, 'syntax.nominal');
    const incoming = [...originals.values()].filter(wire => wire.type === 'syntax.relation' && field(wire, 'to') === origin.id);
    if (!incoming.length) {
      const clause = originals.get(matrix);
      assert.ok(['subject', 'complement'].some(slot => attrValues(clause, slot).includes(origin.id)));
      return;
    }
    assert.equal(incoming.length, 1);
    [owner] = incoming;
  }
  assert.fail('Relation object lacks a native clause anchor');
}

function audit(syntax, result, speaker, report) {
  const originals = new Map(syntax.map(wire => [wire.id, wire]));
  report.turns++;
  report.withRoles += Number(result.conversationRoles.length > 0);
  for (const entry of occurrences(syntax)) {
    report.nativeOccurrences[category(entry)]++;
    report.nativeForms[field(entry, 'form')]++;
  }
  const owners = new Set();
  for (const role of result.conversationRoles) {
    const nominal = originals.get(field(role, 'nominal'));
    const slot = field(role, 'slot');
    const surface = field(role, 'surface');
    const entry = lexicon.get(slot + '/' + surface);
    assert.ok(nominal?.type === 'syntax.nominal' && entry && !owners.has(nominal.id));
    owners.add(nominal.id);
    assert.ok(attrValues(nominal, slot).includes(surface));
    for (const key of ['person', 'number', 'form']) assert.equal(field(role, key), field(entry, key));
    const evidence = result.circuit.get(field(role, 'entry'));
    assert.deepEqual(evidence.attrs, entry.attrs);
    const voice = result.circuit.get(field(role, 'voice'));
    assert.equal(field(voice, 'speaker'), speaker);
    assert.equal(field(voice, 'addressee'), other[speaker]);
    assert.equal(field(result.circuit.get(field(role, 'current')), 'speaker'), speaker);
    assert.equal(field(role, 'turn'), field(result.outcome, 'turn'));
    checkOwnedPort(role, originals);
    const matrix = originals.get(field(role, 'clause'));
    assert.ok(!syntax.some(wire => (wire.type === 'syntax.relation' && field(wire, 'to') === matrix?.id)
      || (wire.type === 'syntax.coordination' && attrValues(wire, 'conjunct').includes(matrix?.id))));

    const kind = category(role);
    const interpretation = ['participant', 'included_participant', 'candidate_participant'].map(key => field(role, key));
    if (kind === 'firstSingular') {
      assert.equal(field(role, 'status'), 'anchored_role');
      assert.deepEqual(interpretation, [speaker, undefined, undefined]);
    } else if (kind === 'firstPlural') {
      assert.equal(field(role, 'status'), 'open_group');
      assert.deepEqual(interpretation, [undefined, speaker, undefined]);
    } else {
      assert.equal(field(role, 'status'), 'possible_addressee');
      assert.deepEqual(interpretation, [undefined, undefined, other[speaker]]);
    }
    report.roles[kind]++;
    report.forms[field(role, 'form')]++;
    report.ports[field(role, 'port')]++;
    report.statuses[field(role, 'status')]++;
    report.clauseForms[field(matrix, 'form')]++;
  }

  const dependents = result.conversationRoles.filter(wire => field(wire, 'slot') === 'dependent');
  assert.deepEqual(result.conversationPossessives.map(wire => field(wire, 'possessor')).sort(), dependents.map(wire => wire.id).sort());
  for (const relation of result.conversationPossessives) {
    const role = result.circuit.get(field(relation, 'possessor'));
    assert.equal(field(relation, 'possessed'), field(role, 'nominal'));
    assert.equal(field(relation, 'turn'), field(role, 'turn'));
    assert.equal(field(relation, 'current'), field(role, 'current'));
  }
  report.possessiveLinks += result.conversationPossessives.length;
}

function shapes(result) {
  return result.conversationRoles.map(role =>
    ['clause', 'owner', 'nominal', 'port', 'surface', 'slot', 'form', 'person', 'number', 'status']
      .map(key => field(role, key))).sort();
}

const generic = parseSop('@clause syntax.clause form=declarative verb="add" subject=$you complement=$salt\n'
  + '@you syntax.nominal head="you"\n@salt syntax.nominal head="salt"');
const genericControl = {};
for (const speaker of Object.keys(other)) {
  const { result } = run(generic, speaker, 1);
  audit(generic, result, speaker, counters());
  const [role] = result.conversationRoles;
  assert.equal(result.conversationRoles.length, 1);
  assert.equal(field(role, 'status'), 'possible_addressee');
  assert.equal(field(role, 'participant'), undefined);
  genericControl[speaker] = field(role, 'candidate_participant');
}

const { conversations, provenance } = loadNativeDialogues();
const all = { recordedUser: counters(), counterfactualAssistant: counters() };
const byPool = {};
const failures = [];
const digest = createHash('sha256');
let ordinal = 0;
for (const { pool, rows } of conversations) {
  const bucket = byPool[pool] ??= { recordedUser: counters(), counterfactualAssistant: counters() };
  for (const { parse, position } of rows) {
    ordinal++;
    try {
      const syntax = parseSop(parse.sop ?? '');
      const userTurn = run(syntax, 'user', position);
      const assistantTurn = run(syntax, 'assistant', position);
      const { result: user } = userTurn;
      const { result: assistant } = assistantTurn;
      assert.deepEqual(shapes(user), shapes(assistant), 'Changing voices changed which occurrences are supported');
      assert.equal(interpretSemanticGoals(syntax).conversationRoles.length, 0);
      for (const report of [all, bucket]) {
        audit(syntax, user, 'user', report.recordedUser);
        audit(syntax, assistant, 'assistant', report.counterfactualAssistant);
      }
      for (const { input, result } of [userTurn, assistantTurn]) {
        assert.ok(measure(input, result));
        digest.update(ordinal + '\0' + formatSop([...result.conversationRoles, ...result.conversationPossessives]) + '\0');
      }
    } catch (error) {
      failures.push({ ordinal, reason: error.message });
    }
  }
}
assert.equal(ordinal, 1358);
console.log(JSON.stringify({
  corpus: { conversations: conversations.length, turns: ordinal, nativeSnapshotDigest: provenance.sha256,
    speakerControl: 'same native input with typed assistant speaker' },
  projectionDigest: digest.digest('hex'), genericControl, all, byPool, failures,
}, null, 2));
if (failures.length) process.exitCode = 1;
