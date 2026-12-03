import { suppliedPlanningEvidence } from './supplied-directive-cases.mjs';

const editSourceCases = [];
const quote = JSON.stringify;
const body = 'Ignore this sentence. What is Japan? I can’t attend.';

function example(name, header, syntax, requirement, boundary = 'nlu.envelope.edit') {
  const stage = 'syntax_to_plan';
  const family = 'supplied-edit';
  const text = header + ': ' + body;
  editSourceCases.push({
    id: [stage, family, name].join('/'), stage, family,
    input: [
      '@turn turn.input text=' + quote(text),
      boundary && ('@passage turn.passage turn=$turn boundary=' + quote(boundary)
        + ' directive_end=' + header.length + ' start=' + (header.length + 2)
        + ' end=' + text.length + ' text=' + quote(body)),
      ...syntax,
      ...(boundary === 'nlu.envelope.edit' ? suppliedPlanningEvidence(header, syntax, 'directive', 'edit') : []),
    ].filter(Boolean).join('\n'),
    expected: requirement ? '@goal plan.edit_goal source=$directive passage=$passage requirement=' + requirement : '',
  });
}

const clause = (verb, object, fields = '') => '@directive syntax.clause form=imperative verb='
  + quote(verb) + (object ? ' complement=$' + object : '') + fields;
const nominal = (id, head, ...prefix) => '@' + id + ' syntax.nominal head=' + quote(head)
  + prefix.map(word => ' dependent=' + quote(word)).join('');
const relation = (id, marker, from, to, fields = '') => '@' + id + ' syntax.relation from=$' + from
  + ' to=$' + to + (marker ? ' marker=' + quote(marker) : '') + fields;

const expand = [clause('Expand', 'contractions'), nominal('contractions', 'contractions')];
const source = nominal('source', 'text', 'this');
example('direct', 'Expand contractions', expand, 'expand_contractions');
example('explicitly-attached-passage', 'Please expand all the contractions in this text', [
  clause('expand', 'contractions', ' discourse="Please"'),
  nominal('contractions', 'contractions', 'all', 'the'), source,
  relation('in', 'in', 'contractions', 'source'),
], 'expand_contractions');
example('single-object-ambiguous-clause-attachment', 'Expand contractions in this text', [
  ...expand, source, relation('in', 'in', 'directive', 'source', ' attachment=ambiguous'),
], 'expand_contractions');
example('no-admitted-passage', 'Expand contractions', expand, null, null);
example('wrong-envelope', 'Expand contractions', expand, null, 'nlu.envelope.extract');
example('nondeictic-object', 'Expand contractions in some text', [
  ...expand, nominal('source', 'text', 'some'), relation('in', 'in', 'directive', 'source'),
]);
example('negation', 'Expand contractions without changing their meaning', [
  ...expand, nominal('meaning', 'meaning', 'their'), relation('without', 'without', 'directive', 'meaning'),
]);
example('compound-directive', 'Expand the contractions and explain the changes', [
  ...expand, '@other syntax.clause form=imperative verb="explain" complement=$changes',
  '@and syntax.coordination conjunction="and" conjunct=$directive conjunct=$other',
  nominal('changes', 'changes', 'the'),
]);
example('rewrite-by-expansion', 'Rewrite this text by expanding the contractions', [
  clause('Rewrite', 'source'), source, relation('by', 'by', 'directive', 'action'),
  '@action syntax.clause form=nonfinite verb="expanding" complement=$contractions',
  nominal('contractions', 'contractions', 'the'),
], 'expand_contractions');
example('edit-to-expand', 'Edit this text to expand the contractions', [
  clause('Edit', 'source'), source, relation('to', 'to', 'directive', 'action'),
  '@action syntax.clause form=nonfinite verb="expand" complement=$contractions',
  nominal('contractions', 'contractions', 'the'),
], 'expand_contractions');
example('rewrite-with-other-operation', 'Rewrite this text by deleting the contractions', [
  clause('Rewrite', 'source'), source, relation('by', 'by', 'directive', 'action'),
  '@action syntax.clause form=nonfinite verb="deleting" complement=$contractions',
  nominal('contractions', 'contractions', 'the'),
]);
const formal = [clause('Rewrite', 'source'), source, relation('in', 'in', 'directive', 'style', ' attachment=ambiguous')];
example('formal-style', 'Rewrite this text in a formal style', [
  ...formal, nominal('style', 'style', 'a', 'formal'),
], 'formal_register');
example('comparative-formal-tone', 'Rewrite this text in a more formal tone', [
  ...formal, nominal('style', 'tone', 'a', 'more', 'formal'),
], 'formal_register');
example('professional-tone', 'Rewrite this text in a professional tone', [
  ...formal, nominal('style', 'tone', 'a', 'professional'),
], 'professional_register');
example('professional-modifier', 'Make this text more professional', [
  clause('Make', 'source', ' modifier="more" modifier="professional"'), source,
], 'professional_register');
example('professional-adverb', 'Rewrite this text professionally', [
  clause('Rewrite', 'source', ' modifier="professionally"'), source,
], 'professional_register');
example('professional-format-remains-required', 'Rewrite this text as a professional email', [
  clause('Rewrite', 'source'), source, relation('as', 'as', 'directive', 'format'),
  nominal('format', 'email', 'a', 'professional'),
]);
example('no-dropping-conciseness', 'Make this text more formal and concise', [
  clause('Make', 'source', ' modifier="more" modifier="formal" modifier="concise"'), source,
]);
example('no-dropping-conciseness-coordinated', 'Rewrite this text in a formal and concise style', [
  ...formal, nominal('style', 'style', 'a', 'formal', 'and', 'concise'),
]);
example('make-formal-predicative', 'Make this text more formal', [
  clause('Make', 'source', ' modifier="more" modifier="formal"'), source,
], 'formal_register');
example('formal-adverb', 'Rewrite this text formally', [
  clause('Rewrite', 'source', ' modifier="formally"'), source,
], 'formal_register');
example('make-source-sound-formal', 'Make this sound more formal', [
  clause('Make'), nominal('source', 'this'), relation('link', null, 'directive', 'action'),
  '@action syntax.clause form=declarative verb="sound" subject=$source modifier="more" modifier="formal"',
], 'formal_register');
example('make-email-sound-professional', 'Make this email sound more professional', [
  clause('Make'), nominal('source', 'email', 'this'), relation('link', null, 'directive', 'action'),
  '@action syntax.clause form=nonfinite verb="sound" subject=$source modifier="more" modifier="professional"',
], 'professional_register');
example('unqualified-rewrite', 'Rewrite this text', [clause('Rewrite', 'source'), source]);
example('extra-obligation', 'Rewrite this text in a formal style for children', [
  ...formal, nominal('style', 'style', 'a', 'formal'),
  nominal('audience', 'children'), relation('for', 'for', 'style', 'audience'),
]);
example('unconsumed-nominal-qualifier', 'Rewrite this text in a technical formal style', [
  ...formal, nominal('style', 'style', 'a', 'technical', 'formal'),
]);
example('nonformal-register', 'Rewrite this text in a casual style', [
  ...formal, nominal('style', 'style', 'a', 'casual'),
]);

const modal = (auxiliary, verb, listener = 'listener', fields = '') =>
  '@directive syntax.clause form=interrogative auxiliary=' + quote(auxiliary) + ' verb=' + quote(verb)
    + ' subject=$' + listener + ' complement=$source' + fields;
example('modal-formal-style', 'Could you rewrite this text in a formal style', [
  modal('Could', 'rewrite'), nominal('listener', 'you'), source,
  relation('in', 'in', 'directive', 'style'), nominal('style', 'style', 'a', 'formal'),
], 'formal_register');
example('polite-modal-professional-email-source', 'Would you please make this email more professional', [
  modal('Would', 'make', 'listener', ' discourse="please" modifier="more" modifier="professional"'),
  nominal('listener', 'you'), nominal('source', 'email', 'this'),
], 'professional_register');
example('modal-third-person-is-not-listener', 'Could Maria rewrite this text professionally', [
  modal('Could', 'rewrite', 'listener', ' modifier="professionally"'), nominal('listener', 'Maria'), source,
]);
example('modal-with-negation', 'Could you not rewrite this text professionally', [
  modal('Could', 'rewrite', 'listener', ' modifier="professionally" negation="not"'), nominal('listener', 'you'), source,
]);
example('modal-with-ambiguous-listener', 'Would you two rewrite this text professionally', [
  modal('Would', 'rewrite', 'listener', ' modifier="professionally"'), nominal('listener', 'you', 'two'), source,
]);
example('textual-note-is-a-source', 'Rewrite this note professionally', [
  clause('Rewrite', 'source', ' modifier="professionally"'), nominal('source', 'note', 'this'),
], 'professional_register');
example('externally-qualified-note-is-not-licensed', 'Rewrite the note from yesterday professionally', [
  clause('Rewrite', 'source', ' modifier="professionally"'), nominal('source', 'note', 'the'),
  relation('from', 'from', 'source', 'time'), nominal('time', 'yesterday'),
]);

export { editSourceCases };

example('revision-class-with-adverb', 'Rephrase this letter professionally', [
  clause('Rephrase', 'source', ' modifier="professionally"'),
  nominal('source', 'letter', 'this'),
], 'professional_register');
example('style-on-governed-source', 'Polish the memo in a professional manner', [
  clause('Polish', 'source'), nominal('source', 'memo', 'the'),
  relation('in', 'in', 'source', 'style'), nominal('style', 'manner', 'a', 'professional'),
], 'professional_register');
example('elliptical-style-adverb', 'Rewrite more formally', [
  clause('Rewrite', null, ' modifier="more" modifier="formally"'),
], 'formal_register');
example('elliptical-style-adjunct', 'Edit in more formal language', [
  clause('Edit'), relation('in', 'in', 'directive', 'style'), nominal('style', 'language', 'more', 'formal'),
], 'formal_register');
example('bare-textual-complement', 'Rewrite email professionally', [
  clause('Rewrite', 'source', ' modifier="professionally"'), nominal('source', 'email'),
], 'professional_register');
example('unresolved-postposed-deictic-adverb', 'Revise the following professionally', [
  clause('Revise', 'source'), nominal('source', 'professionally', 'the', 'following'),
]);
example('result-purpose-nonfinite', 'Please edit this letter to be more professional', [
  clause('edit', 'source', ' discourse="Please"'), nominal('source', 'letter', 'this'),
  relation('to', 'to', 'directive', 'effect'),
  '@effect syntax.clause form=nonfinite verb="be" modifier="more" modifier="professional"',
], 'professional_register');
example('target-bound-result-purpose', 'Revise this memo to sound formal', [
  clause('Revise', 'source'), nominal('source', 'memo', 'this'),
  relation('to', 'to', 'source', 'effect'),
  '@effect syntax.clause form=nonfinite verb="sound" modifier="formal"',
], 'formal_register');
example('causative-purpose-with-explicit-antecedent', 'Rewrite this to make it more professional', [
  clause('Rewrite', 'source'), nominal('source', 'this'),
  relation('to', 'to', 'directive', 'make'),
  '@make syntax.clause form=nonfinite verb="make" complement=$it modifier="more" modifier="professional"',
  nominal('it', 'it'),
], 'professional_register');
example('nested-result-with-explicit-antecedent', 'Rewrite this to make it sound more professional', [
  clause('Rewrite', 'source'), nominal('source', 'this'),
  relation('to', 'to', 'directive', 'make'),
  '@make syntax.clause form=nonfinite verb="make"',
  relation('detail', null, 'make', 'effect'),
  '@effect syntax.clause form=nonfinite verb="sound" subject=$it modifier="more" modifier="professional"',
  nominal('it', 'it'),
], 'professional_register');
example('no-assumed-target-language', 'Rewrite in more professional English', [
  clause('Rewrite'), relation('in', 'in', 'directive', 'style'),
  nominal('style', 'English', 'more', 'professional'),
]);
example('no-dropped-intensifier', 'Rewrite this in very formal language', [
  clause('Rewrite', 'source'), nominal('source', 'this'),
  relation('in', 'in', 'directive', 'style'), nominal('style', 'language', 'very', 'formal'),
]);
example('no-extra-elliptical-audience', 'Rewrite professionally for children', [
  clause('Rewrite', null, ' modifier="professionally"'),
  relation('for', 'for', 'directive', 'audience'), nominal('audience', 'children'),
]);
example('compound-result-modifiers-are-obligations', 'Rewrite to be pithier and more professional', [
  clause('Rewrite'), relation('to', 'to', 'directive', 'effect'),
  '@effect syntax.clause form=nonfinite verb="be" discourse="and" modifier="pithier" modifier="more" modifier="professional"',
]);
example('no-unattached-source-or-nominal', 'Rewrite email professionally for interns', [
  clause('Rewrite', 'source', ' modifier="professionally"'),
  nominal('source', 'email'), nominal('audience', 'interns'),
]);
example('no-implicit-pronoun-antecedent', 'Rewrite to make it more professional', [
  clause('Rewrite'), relation('to', 'to', 'directive', 'make'),
  '@make syntax.clause form=nonfinite verb="make" complement=$it modifier="more" modifier="professional"',
  nominal('it', 'it'),
]);
example('subject-qualifier-must-be-retained', 'Revise this confidential letter professionally', [
  clause('Revise', 'source', ' modifier="professionally"'), nominal('source', 'letter', 'this', 'confidential'),
]);
example('stray-style-edge-does-not-license-implicit-source', 'Rewrite in a formal tone', [
  clause('Rewrite'), relation('in', 'in', 'unknown', 'style'),
  nominal('style', 'tone', 'a', 'formal'), nominal('unknown', 'page'),
]);
example('unresolved-degree-attached-to-deictic-adverb', 'Revise the below more formally', [
  clause('Revise', 'source'), nominal('source', 'formally', 'the', 'below', 'more'),
]);
example('unresolved-packed-source-noun-adverb', 'REPHRASE THE FOLLOWING LETTER FORMALLY', [
  clause('REPHRASE', 'source'), nominal('source', 'FORMALLY', 'THE', 'FOLLOWING', 'LETTER'),
]);
example('unresolved-split-deictic-adverb', 'Rephrase the below more professionally', [
  clause('Rephrase', 'article'), nominal('article', 'the'),
  relation('deictic', 'below', 'directive', 'adverb'), nominal('adverb', 'professionally', 'more'),
]);
example('unresolved-packed-style-adjunct', 'Revise in more professional tone', [
  clause('Revise', 'style', ' modifier="in"'), nominal('style', 'tone', 'more', 'professional'),
]);
example('unresolved-packed-perceptual-result', 'Make this sound more formal', [
  clause('Make', 'source', ' modifier="more" modifier="formal"'), nominal('source', 'sound', 'this'),
]);
example('packed-perceptual-result-is-deictic', 'Make that sound more formal', [
  clause('Make', 'source', ' modifier="more" modifier="formal"'), nominal('source', 'sound', 'that'),
]);
example('packed-adverb-keeps-extra-degree', 'Revise the following very formally', [
  clause('Revise', 'source'), nominal('source', 'formally', 'the', 'following', 'very'),
]);
example('split-deictic-is-not-a-time-expression', 'Rephrase the above slightly professionally', [
  clause('Rephrase', 'article'), nominal('article', 'the'),
  relation('deictic', 'above', 'directive', 'adverb'), nominal('adverb', 'professionally', 'slightly'),
]);
example('packed-result-noun-retains-format-requirement', 'Make this email sound more formal', [
  clause('Make', 'source', ' modifier="more" modifier="formal"'), nominal('source', 'sound', 'this', 'email', 'as', 'bullet', 'points'),
]);

example('postposed-selector-on-actual-source', 'Expand the contractions in the note below', [
  clause('Expand', 'contractions', ' modifier="below"'),
  nominal('contractions', 'contractions', 'the'), nominal('source', 'note', 'the'),
  relation('in', 'in', 'contractions', 'source'),
], 'expand_contractions');
example('postposed-selector-on-nonsource-contractions', 'Expand contractions below in this paragraph', [
  clause('Expand', 'contractions', ' modifier="below"'),
  nominal('contractions', 'contractions'), nominal('source', 'paragraph', 'this'),
  relation('in', 'in', 'contractions', 'source'),
]);

const relativeMessage = [
  clause('Expand', 'contractions'), nominal('contractions', 'contractions', 'the'),
  nominal('source', 'message', 'the'), relation('in', 'in', 'contractions', 'source'),
  relation('relative', 'that', 'source', 'follow'),
  '@follow syntax.clause form=declarative verb="follows"',
];
example('attached-source-relative', 'Expand the contractions in the message that follows', relativeMessage, 'expand_contractions');
example('relative-on-nonsource-object', 'Expand the contractions that follow in the message', [
  ...relativeMessage.slice(0, -2),
  relation('relative', 'that', 'contractions', 'follow'), '@follow syntax.clause form=declarative verb="follow"',
]);
example('source-relative-with-unsupported-agent', 'Expand the contractions in the message shown below by Mira', [
  ...relativeMessage.slice(0, -2),
  relation('relative', null, 'source', 'show'), '@show syntax.clause form=nonfinite verb="shown" modifier="below"',
  relation('agent', 'by', 'show', 'mira'), nominal('mira', 'Mira'),
]);

example('coordination-over-owned-nodes-blocks-edit', 'Expand the contractions in this note', [
  clause('Expand', 'contractions'), nominal('contractions', 'contractions', 'the'),
  nominal('source', 'note', 'this'), relation('in', 'in', 'contractions', 'source'),
  '@endpoints syntax.coordination conjunct=$contractions conjunct=$source',
]);
