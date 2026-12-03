import { readFileSync } from 'node:fs';
import { attrFirst, formatSop, parseSop } from '../../src/core/sop.mjs';
import { lexicalSpans } from '../../src/nlu/lexical-spans.mjs';

const quote = JSON.stringify;
const cases = [];
const modals = readFileSync(new URL('../../knowledge/preferences/defaults/supplied-directive.sop', import.meta.url), 'utf8');

function alignedEvidence(header, syntax, clauseId, boundary) {
  const sop = syntax.join('\n');
  const grammar = parseSop(sop);
  const clause = grammar.find(({ id }) => id === clauseId);
  const spans = lexicalSpans('turn', header, sop);
  const span = (source, field) => spans.find(wire =>
    attrFirst(wire, 'source') === source && attrFirst(wire, 'field') === field);
  const verbSpan = span(clauseId, 'verb');
  if (!clause || !verbSpan) return { spans, witness: null };
  const verb = attrFirst(clause, 'verb').toLowerCase();
  const subject = attrFirst(clause, 'subject');
  const listener = subject && grammar.find(({ id }) => id === subject);
  const form = attrFirst(clause, 'form');
  let witness = '@witness sem.supplied_directive turn=$turn passage=$passage envelope=$' + boundary
    + ' clause=$' + clauseId + ' verb=' + quote(verb) + ' verb_span=$' + verbSpan.id
    + grammar.filter(wire => wire.type === 'syntax.coordination').map(wire => wire.id).sort()
      .map(id => ' pending_coordination=$' + id).join('');
  if (form === 'imperative') {
    return { spans, witness: witness + ' form=imperative', verb };
  }
  const listenerSpan = span(subject, 'head');
  const modalSpan = span(clauseId, 'auxiliary');
  if (form !== 'interrogative' || !listenerSpan || !modalSpan
    || attrFirst(clause, 'negation') || attrFirst(listener, 'head')?.toLowerCase() !== 'you'
    || attrFirst(listener, 'dependent')) return { spans, witness: null };
  witness += ' form=modal listener=$' + subject + ' listener_span=$' + listenerSpan.id + ' modal_span=$' + modalSpan.id;
  return { spans, witness, verb };
}

export function suppliedPlanningEvidence(header, syntax, clause, purpose) {
  const boundary = 'nlu.envelope.' + purpose;
  const { spans, witness, verb } = alignedEvidence(header, syntax, clause, boundary);
  if (!witness) return [];
  return [
    '@' + boundary + ' nlu.source_envelope purpose=' + purpose + ' directive_role=affirmative_operation verb=' + quote(verb)
      + ' separator=":" max_header=256' + (['reshape', 'edit'].includes(purpose) ? ' family=transform' : ''),
    ...(witness.includes(' form=modal ') ? [modals] : []),
    formatSop(spans),
    witness,
  ];
}

const body = 'Turn this into code. The garden reopened yesterday.';
const syntax = [
  '@clause syntax.clause form=interrogative auxiliary="Could" verb="summarize" subject=$listener complement=$object',
  '@listener syntax.nominal head="you"',
  '@object syntax.nominal head="passage" dependent="this"',
];
const header = 'Could you summarize this passage';
const makeContext = (directive = header) => [
  '@turn turn.input text=' + quote(directive + ': ' + body),
  '@passage turn.passage turn=$turn boundary="nlu.envelope.extract" directive_end=' + directive.length
    + ' start=' + (directive.length + 2) + ' end=' + (directive.length + 2 + body.length) + ' text=' + quote(body),
];
const { spans, witness } = alignedEvidence(header, syntax, 'clause', 'nlu.envelope.extract');
const check = (name, context, grammar, evidence, expected = '') =>
  cases.push({ id: 'syntax_to_semantics/supplied-directive/' + name, stage: 'syntax_to_semantics',
    family: 'supplied-directive', input: [...context, ...grammar, formatSop(evidence)].join('\n'), expected,
    withoutDefaults: ['sem.forms.2', 'sem.forms.6', 'nominal.phrase.policy'] });
const context = makeContext();
check('aligned-modal', context, syntax, spans, witness);
check('no-aligned-verb', context, syntax, spans.filter(wire => attrFirst(wire, 'field') !== 'verb'));
check('cross-turn-passage', [...context.slice(0, 1),
  '@foreign turn.input text="Another request."', context[1].replace('turn=$turn', 'turn=$foreign')], syntax, spans);
check('wrong-envelope', [context[0], context[1].replace('nlu.envelope.extract', 'nlu.envelope.edit')], syntax, spans);
const negativeHeader = 'Could you not summarize this passage';
const negativeSyntax = [syntax[0] + ' negation="not"', ...syntax.slice(1)];
check('negated-modal', makeContext(negativeHeader), negativeSyntax, lexicalSpans('turn', negativeHeader, negativeSyntax.join('\n')));
const wrongVerbSpan = spans.map(wire => attrFirst(wire, 'field') === 'verb'
  ? { ...wire, attrs: { ...wire.attrs, end: [String(header.length + 3)] } } : wire);
check('verb-outside-directive', context, syntax, wrongVerbSpan);

const coordinatedHeader = 'Could you summarize this passage and compare two towns';
const coordinated = [
  ...syntax,
  '@compare syntax.clause form=imperative verb="compare" complement=$towns',
  '@towns syntax.nominal head="towns" dependent="two"',
  '@and syntax.coordination conjunction="and" conjunct=$clause conjunct=$compare',
];
const coordinatedContext = makeContext(coordinatedHeader);
const coordinatedAligned = alignedEvidence(coordinatedHeader, coordinated, 'clause', 'nlu.envelope.extract');
check('local-modal-retains-pending-coordination', coordinatedContext, coordinated,
  coordinatedAligned.spans, coordinatedAligned.witness);

const planning = suppliedPlanningEvidence(header, syntax, 'clause', 'extract');
const planCase = (name, context, evidence, expected = '') => cases.push({
  id: 'syntax_to_plan/supplied-directive/' + name, stage: 'syntax_to_plan', family: 'supplied-directive',
  input: [...context, ...syntax, ...evidence].join('\n'), expected,
});
planCase('modal-listener-is-not-a-second-source', context, planning,
  '@goal plan.extract_goal source=$clause passage=$passage mode=max');
planCase('planning-missing-witness', context, planning.slice(0, -1));
planCase('planning-cross-turn-witness', [...context, '@foreign turn.input text="Another request."'],
  [...planning.slice(0, -1), planning.at(-1).replace('turn=$turn', 'turn=$foreign')]);

const patchWitness = (evidence, patch) => [...evidence.slice(0, -1), patch(evidence.at(-1))];
planCase('planning-crossed-verb-span', context, patchWitness(planning, witness => witness.replace(
  /verb_span=\$\S+/u, 'verb_span=$' + spans.find(wire => attrFirst(wire, 'field') === 'head').id)));
planCase('planning-crossed-modal-span', context, patchWitness(planning, witness => witness.replace(
  /modal_span=\$\S+/u, 'modal_span=$' + spans.find(wire => attrFirst(wire, 'field') === 'verb').id)));
planCase('planning-multiple-witnesses', context, [...planning, planning.at(-1).replace('@witness', '@other-witness')]);

const editHeader = 'Could you expand contractions';
const editSyntax = [
  '@clause syntax.clause form=interrogative auxiliary="Could" verb="expand" subject=$listener complement=$object',
  '@listener syntax.nominal head="you"',
  '@object syntax.nominal head="contractions"',
];
const editContext = makeContext(editHeader).map(row => row.replace('nlu.envelope.extract', 'nlu.envelope.edit'));
const edit = suppliedPlanningEvidence(editHeader, editSyntax, 'clause', 'edit');
const editCase = (name, grammar, evidence, expected = '') => cases.push({
  id: 'syntax_to_plan/supplied-directive/' + name, stage: 'syntax_to_plan', family: 'supplied-directive',
  input: [...editContext, ...grammar, ...evidence].join('\n'), expected,
});
editCase('planning-verified-modal-edit', editSyntax, edit,
  '@goal plan.edit_goal source=$clause passage=$passage requirement=expand_contractions');
editCase('planning-edit-falsely-claims-imperative', editSyntax,
  patchWitness(edit, witness => witness.replace(/ form=modal .*$/u, ' form=imperative')));
editCase('planning-edit-crossed-listener-span', editSyntax,
  patchWitness(edit, witness => witness.replace(/listener_span=\$\S+/u,
    'listener_span=$' + lexicalSpans('turn', editHeader, editSyntax.join('\n')).find(wire =>
      attrFirst(wire, 'source') === 'object' && attrFirst(wire, 'field') === 'head').id)));

// Change the consumer label and verb together. Eligibility belongs to the
// declared role, while planning still needs a consumer for that purpose.
const syntheticBoundary = 'nlu.envelope.annotation';
const syntheticPolicy = '@' + syntheticBoundary + ' nlu.source_envelope purpose=annotate verb="annotate"'
  + ' layout_policy=$nlu.layout.passage max_header=256';
const admissionLayout = parseSop(readFileSync(new URL('../../knowledge/stages/admission/source-envelope.sop', import.meta.url), 'utf8'))
  .filter(wire => wire.id === 'nlu.layout.passage');
for (const [form, directive, grammar] of [
  ['imperative', 'Annotate this passage', [
    '@clause syntax.clause form=imperative verb="Annotate" complement=$object', syntax[2],
  ]],
  ['modal', 'Could you annotate this passage', syntax.map(row => row.replace('"summarize"', '"annotate"'))],
]) {
  const context = makeContext(directive).map(row => row.replace('nlu.envelope.extract', syntheticBoundary));
  const { spans, witness } = alignedEvidence(directive, grammar, 'clause', syntheticBoundary);
  const optedIn = syntheticPolicy + ' directive_role=affirmative_operation';
  check('unfamiliar-purpose-with-role-' + form, [...context, optedIn], grammar, spans, witness);
  check('same-layout-without-role-' + form, [...context, syntheticPolicy], grammar, spans);
  cases.push({
    id: 'syntax_to_plan/supplied-directive/unfamiliar-purpose-without-consumer-' + form,
    stage: 'syntax_to_plan', family: 'supplied-directive',
    input: [...context, optedIn, formatSop(admissionLayout), ...grammar, formatSop(spans), witness,
      ...(form === 'modal' ? [modals] : [])].join('\n'),
    expected: '',
  });
}

const coordinatedPlanning = suppliedPlanningEvidence(coordinatedHeader, coordinated, 'clause', 'extract');
const coordinatedPlan = (name, grammar, evidence) => cases.push({
  id: 'syntax_to_plan/supplied-directive/' + name, stage: 'syntax_to_plan', family: 'supplied-directive',
  input: [...coordinatedContext, ...grammar, ...evidence].join('\n'), expected: '',
});
coordinatedPlan('verified-local-directive-does-not-authorize-extract', coordinated, coordinatedPlanning);
coordinatedPlan('published-directive-cannot-omit-coordination', coordinated,
  patchWitness(coordinatedPlanning, tuple => tuple.replace(' pending_coordination=$and', '')));
coordinatedPlan('published-directive-cannot-duplicate-coordination', coordinated,
  patchWitness(coordinatedPlanning, tuple => tuple + ' pending_coordination=$and'));

export { cases as suppliedDirectiveCases };
