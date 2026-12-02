import { suppliedPlanningEvidence } from './supplied-directive-cases.mjs';

const directive = 'Summarize this numbered list in one sentence';
const source = '1. Spruce fell.\n2. Pelicans nested.';
const text = directive + ': ' + source;
const syntax = [
  '@clause syntax.clause form=imperative verb="Summarize" complement=$object',
  '@object syntax.nominal dependent="this" dependent="numbered" head="list"',
  '@link syntax.relation marker="in" from=$clause to=$count',
  '@count syntax.nominal dependent="one" head="sentence"',
];

// Prose segmentation treats a bare list marker as a sentence. The known
// numbered selector must not license this plan until the extractor can
// distinguish layout markers from content.
export const suppliedSelectorAuditCases = [{
  id: 'syntax_to_plan/supplied-selector-audit/numbered-input-is-not-prose',
  stage: 'syntax_to_plan',
  family: 'supplied-selector-audit',
  input: [
    '@turn turn.input text=' + JSON.stringify(text),
    '@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=' + directive.length
      + ' start=' + (directive.length + 2) + ' end=' + text.length + ' text=' + JSON.stringify(source),
    ...syntax,
    ...suppliedPlanningEvidence(directive, syntax, 'clause', 'extract'),
  ].join('\n'),
  expected: '',
}];
