import { createHash } from 'node:crypto';
import { readdirSync, writeFileSync } from 'node:fs';
import { loadLegacyStageCase } from '../../../evaluation/legacy-fixture.mjs';

const family = 'syntax_to_semantics/semantic-reference/';
const prefix = encodeURIComponent(family);
const roots = new URL('../../cases/syntax_to_semantics/', import.meta.url);
const saved = new Map();
for (const name of readdirSync(roots).sort()) {
  if (name.startsWith(prefix) && name.endsWith('.md')) {
    const root = decodeURIComponent(name.slice(0, -3)).slice(family.length);
    const { input } = loadLegacyStageCase(family + root);
    saved.set(root, input);
  }
}
const batch = [...saved].map(([root, input]) => ({ id: root, origin: 'saved', root, input }));
const variants = [];
const mixed = 'prior-mention-competes-with-previous-turn-topic';
const local = 'all-earlier-governed-participants-remain-candidates';
const focus = 'two-previous-topics-preserve-both-candidates';
const policyRows = (local, focus, id = 'policy') => [
  `@${id} sem.reference_policy name="${id}"`,
  ...(local === null ? [] : [`@${id}.local sem.reference_preference policy=$${id} origin=prior_mention rank=${local}`]),
  ...(focus === null ? [] : [`@${id}.history sem.reference_preference policy=$${id} origin=previous_description rank=${focus}`]),
].join('\n');
const ordinaryPolicy = policyRows(10, 20);
const reversePolicy = policyRows(20, 10);
const tiedPolicy = policyRows(10, 10);
const secondFocus = '@other session.focus kind=description relation=description entity="Spain" turn=3 result_id="verified"';
const thirdFocus = '@third session.focus kind=description relation=description entity="Greece" turn=3 result_id="verified"';
const singleFocus = '@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"';
const withLines = (input, ...lines) => [input, ...lines].join('\n');
function add(id, root, edit, decision, selected, candidates) {
  const input = edit(saved.get(root));
  if (input === saved.get(root)) throw new Error('Intervention did not change ' + id);
  variants.push({ id, origin: 'generated-intervention', root, input, decision, selected, candidates });
}

add('explicit-local-precedence', mixed, input => withLines(input, ordinaryPolicy), 'assumed', 'The crate', ['The crate', 'Portugal']);
add('reversed-precedence', mixed, input => withLines(input, reversePolicy), 'assumed', 'Portugal', ['The crate', 'Portugal']);
add('equal-precedence', mixed, input => withLines(input, tiedPolicy), 'tie', null, ['The crate', 'Portugal']);
add('opposing-policies', mixed, input => withLines(input, ordinaryPolicy, policyRows(20, 10, 'opposed')), 'policy_conflict', null, ['The crate', 'Portugal']);
add('reverse-leaves-two-focus-tied', mixed, input => withLines(input, secondFocus, reversePolicy), 'tie', null, ['The crate', 'Portugal', 'Spain']);
add('local-rank-with-three-focus-options', mixed, input => withLines(input, secondFocus, thirdFocus), 'assumed', 'The crate', ['The crate', 'Portugal', 'Spain', 'Greece']);
add('two-local-options-beat-focus-but-tie', local, input => withLines(input, singleFocus, ordinaryPolicy), 'tie', null, ['The crate', 'the cabinet', 'Portugal']);
add('focus-beats-two-local-options', local, input => withLines(input, singleFocus, reversePolicy), 'assumed', 'Portugal', ['The crate', 'the cabinet', 'Portugal']);
add('renamed-two-local-options', local, input => withLines(input.replaceAll('crate', 'chest').replaceAll('cabinet', 'shelter').replaceAll('loose', 'broken'), singleFocus), 'tie', null, ['The chest', 'the shelter', 'Portugal']);
add('stale-focus-cannot-win-override', mixed, input => withLines(input.replace('turn=3', 'turn=2'), reversePolicy), null, null, ['The crate']);
add('explicit-history-recovers-focus', mixed, input => withLines(input.replace('turn=3', 'turn=2'), '@view session.history_view source_turn=2 current_turn=4 input=$focus', reversePolicy), 'assumed', 'Portugal', ['The crate', 'Portugal']);
add('reordered-focus-competition', focus, input => input.split('\n').filter(Boolean).reverse().join('\n'), 'tie', null, ['Portugal', 'Spain']);
add('competing-topic-does-not-replace-local-over-lexical-renames', mixed, input => withLines(input.replaceAll('crate', 'truck').replaceAll('lid', 'key').replaceAll('lost', 'held').replace('Portugal', 'Sweden'), thirdFocus), 'assumed', 'The truck', ['The truck', 'Sweden', 'Greece']);
add('new-prepositional-mixed-competition', 'explicit-prepositional-object', input => withLines(input
  .replace('What is the capital of it?', 'The crane stopped. What is the capital of it?')
  .replace('first=5 last=5 start=23 end=25', 'first=8 last=8 start=42 end=44'),
'@prior syntax.clause form=declarative verb="stopped" subject=$crane',
'@crane syntax.nominal head="crane" dependent="The"',
'@crane.span turn.lexical_span turn=$turn source=$crane field=head occurrence=1 first=1 last=1 start=4 end=9 text="crane"'), 'assumed', 'The crane', ['The crane', 'Portugal']);

add('no-matching-history-rank', mixed, input => withLines(input, policyRows(10, null)), 'unranked', null, ['The crate', 'Portugal']);
add('forged-antecedent-offset', mixed, input => withLines(input.replace('start=4 end=9', 'start=3 end=8'), ordinaryPolicy), 'evidence_conflict', null, ['The crate', 'Portugal']);
add('forged-mention-offset', mixed, input => withLines(input.replace('start=15 end=18', 'start=14 end=17'), ordinaryPolicy), 'evidence_conflict', null, ['The crate', 'Portugal']);
add('explicit-policy-on-quoted-scope', 'quoted-context-does-not-propose-an-antecedent', input => withLines(input, ordinaryPolicy), null, null, []);
add('explicit-policy-on-reported-scope', 'reported-context-does-not-propose-an-antecedent', input => withLines(input, ordinaryPolicy), null, null, []);
add('explicit-policy-on-embedded-scope', 'embedded-context-does-not-propose-an-antecedent', input => withLines(input, ordinaryPolicy), null, null, []);

for (const example of variants) {
  if (['local-rank-with-three-focus-options', 'renamed-two-local-options',
    'reordered-focus-competition', 'competing-topic-does-not-replace-local-over-lexical-renames',
    'new-prepositional-mixed-competition'].includes(example.id)) {
    example.input = withLines(example.input, ordinaryPolicy);
  }
}
const body = JSON.stringify([...batch, ...variants], null, 2) + '\n';
const target = new URL('./inputs.json', import.meta.url);
writeFileSync(target, body, { flag: 'wx' });
writeFileSync(new URL('./inputs.sha256', import.meta.url), createHash('sha256').update(body).digest('hex') + '  inputs.json\n', { flag: 'wx' });
