import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { attrFirst as field, formatSop, parseSop } from '../../../kernel/src/sop.mjs';

export const pools = ['mtbench', 'ifeval', 'arc'];
export const seed = 'a3-native-continuity-v1';
export const perPool = 36;
export const casesDirectory = new URL('cases/', import.meta.url);
export const digest = value => createHash('sha256').update(value).digest('hex');
export const name = ({ pool, filename }) => pool + '-' + filename;
const origin = 'A2 input fixture: ';
const licensing = pool => {
  const directory = '../../../../semantics/eval/official-benchmarks/' + pool;
  return 'Native A2 adaptation under [' + (pool === 'arc' ? 'CC BY-SA 4.0' : 'Apache License 2.0')
    + '](' + directory + '/LICENSE). See [source attribution and changes](' + directory + '/NOTICE).';
};

export function render(item, wires) {
  const source = JSON.stringify(item);
  return [
    '# A3 native goal continuity',
    origin + source,
    licensing(item.pool),
    '## Request',
    '```sop\n' + formatSop(wires) + '\n```',
    '## Result',
    'Preserve every scoped A2 goal and its evidence as open planning obligations. '
      + 'Preserve unresolved alternatives and the original outcome. '
      + 'The semantic input authorizes no action, execution, method or answer.',
  ].join('\n\n') + '\n';
}

export function readCase(document, filename) {
  const [title, source, license, request, body, result, ...extra] = document.trimEnd().split('\n\n');
  assert.equal(title, '# A3 native goal continuity');
  assert.ok(source.startsWith(origin));
  assert.equal(request, '## Request');
  assert.equal(result, '## Result');
  assert.equal(extra.length, 1);
  const item = JSON.parse(source.slice(origin.length));
  assert.deepEqual(Object.keys(item).sort(), ['filename', 'pool', 'promptDigest', 'sourceDigest']);
  assert.ok(pools.includes(item.pool));
  assert.equal(license, licensing(item.pool));
  assert.match(item.filename, /^\d{4}-\d{2}\.md$/u);
  for (const checksum of [item.promptDigest, item.sourceDigest]) assert.match(checksum, /^[0-9a-f]{64}$/u);
  assert.equal(filename, name(item));
  const contents = /^```sop\n([\s\S]+)\n```$/u.exec(body)?.[1];
  assert.ok(contents, 'A3 input must be a nonempty SOP circuit');
  const wires = parseSop(contents);
  assert.equal(new Set(wires.map(wire => wire.id)).size, wires.length, 'Duplicate A2 evidence address');
  assert.equal(document, render(item, wires), 'Noncanonical A3 fixture');
  return { item, wires };
}

export function readCases() {
  return readdirSync(casesDirectory).sort().map(filename => {
    const document = readFileSync(new URL(filename, casesDirectory), 'utf8');
    return { filename, document, ...readCase(document, filename) };
  });
}

export function features(wires) {
  const roots = wires.filter(wire => wire.type === 'sem.request_goal');
  const outcome = wires.find(wire => wire.type === 'sem.interpretation_outcome');
  const index = new Map(wires.map(wire => [wire.id, wire]));
  const tags = new Set(['outcome:' + field(outcome, 'status')]);
  if (field(outcome, 'goal_group')) tags.add('unresolved group');
  if (roots.length > 1) tags.add('multiple roots');
  for (const root of roots) {
    const anchor = index.get(field(root, 'clause'));
    tags.add(anchor ? 'matrix:' + field(anchor, 'form') : 'composite');
  }
  const typed = new Map([
    ['sem.information_demand', 'information demand'],
    ['sem.response_constraint_candidate', 'constraint alternative'],
    ['sem.owned_response_constraint_candidate', 'owned constraint'],
    ['sem.goal_role_alternative', 'goal role alternative'],
    ['sem.conversation_role', 'conversation role'],
    ['sem.conversation_possessive', 'possessive'],
    ['sem.participant_site', 'participant site'],
  ]);
  for (const wire of wires) {
    if (typed.has(wire.type)) tags.add(typed.get(wire.type));
    if (wire.type === 'sem.participant_option') tags.add('participant:' + field(wire, 'source'));
    if (wire.type === 'sem.participant_preference' && field(wire, 'tier') === 'linked_local_context') {
      tags.add('linked local context');
    }
  }
  return tags;
}
