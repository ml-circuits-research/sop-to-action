import { answerObligationCases } from './answer-obligation-cases.mjs';
import { directiveRelationCases } from './directive-relation-cases.mjs';
import { suppliedNominalOperationCases } from './supplied-nominal-operation-cases.mjs';
import { suppliedSelectorAuditCases } from './supplied-selector-audit-cases.mjs';
import { reshapePlanningCases } from './reshape-planning-cases.mjs';
import { reshapeCases } from './reshape-cases.mjs';
import { semanticReferenceCases } from './semantic-reference-cases.mjs';
import { artifactRevisionCases } from './artifact-revision-cases.mjs';
import { claimPipelineCases } from './claim-pipeline-cases.mjs';
import { claimCases } from './claim-cases.mjs';
import { fieldCompareCases } from './field-compare-cases.mjs';
import { concisionCases } from './concision-cases.mjs';
import { editPipelineCases } from './edit-pipeline-cases.mjs';
import { spanEditCases } from './span-edit-cases.mjs';
import { documentGroundingCases } from './document-grounding-cases.mjs';
import { documentComposeCases } from './document-compose-cases.mjs';
import { editSourceCases } from './edit-source-cases.mjs';
import { sourceExcerptCases } from './source-excerpt-cases.mjs';
import { boundedDescriptionCases } from './bounded-description-cases.mjs';
import { outputBoundCases } from './output-bound-cases.mjs';
import { unplannedBoundCases } from './unplanned-bound-cases.mjs';
import { fictionGroundingCases } from './fiction-grounding-cases.mjs';
import { graphPathCases } from './graph-path-cases.mjs';
import { storyRealizationCases } from './story-realization-cases.mjs';
import { stateSpaceCases } from './state-space-cases.mjs';
import { nominalReferenceCases } from './nominal-reference-cases.mjs';
import { suppliedDirectiveCases } from './supplied-directive-cases.mjs';
import { extractCases } from './extract-cases.mjs';
import { focusCases } from './focus-cases.mjs';
import { labelCases } from './label-cases.mjs';
import { propertyCases } from './property-cases.mjs';
import { descriptionCases } from './description-cases.mjs';
import { transferCases } from './transfer-cases.mjs';
import { artifactCases } from './artifact-cases.mjs';
import { computationCases } from './computation-cases.mjs';
import { sourceFormCases } from './source-form-cases.mjs';
import { actionApplicationCases } from './action-application-cases.mjs';

// These fixtures name the expected wires directly. The generators only substitute
// English data and bind fixture IDs. They never run a stage to obtain an answer.
const quote = JSON.stringify;
const circuit = (...wires) => wires.flat().join('\n');
const refs = (key, ids) => ids.map((id) => ` ${key}=$${id}`).join('');
const strings = (key, values) => values.map((value) => ` ${key}=${quote(value)}`).join('');

const subjects = [
  { id: 'harbor', label: 'North Harbor', person: 'Amelia Reed', value: 'A sheltered harbor near the lighthouse.', relation: 'description' },
  { id: 'station', label: 'Alder Research Station', person: 'Jonah Finch', value: 'A research station on an island.', relation: 'coordinates' },
  { id: 'library', label: 'Maple Street Public Library', person: 'Nora Vale', value: 'The library opened in 1932.', relation: 'founded' },
  { id: 'oak', label: 'Oak', person: 'Iris Okafor', value: 'An oak can grow for several centuries.', relation: 'description' },
  { id: 'greenhouse', label: 'East-Side Greenhouse', person: 'Samira Lloyd', value: 'It grows orchids, ferns, and mosses.', relation: 'coordinates' },
  { id: 'cafe', label: 'Café Meridian', person: 'Ada Rivera', value: 'The café serves “house blend” coffee.', relation: 'description' },
  { id: 'museum', label: 'River History Museum', person: 'Theo Price', value: 'The sign reads "Local history" #17.', relation: 'founded' },
  { id: 'beacon', label: 'Beacon No. 7', person: 'Avery Chen', value: 'The beacon marks the eastern channel.', relation: 'coordinates' },
];

const examples = [];

function family(stage, name, build, profiles = subjects) {
  for (const profile of profiles) {
    examples.push({ id: `${stage}/${name}/${profile.id}`, stage, family: name, ...build(profile) });
  }
}

function clause(id, { form = 'interrogative', verb = 'is', subject, complements = [], ...other } = {}) {
  return `@${id} syntax.clause form=${form}${strings('verb', verb ? [verb] : [])}`
    + refs('subject', subject ? [subject] : []) + refs('complement', complements)
    + Object.entries(other).map(([key, values]) => strings(key, values)).join('');
}

function nominal(id, text) {
  const parts = text.split(' ');
  const head = parts.pop();
  return `@${id} syntax.nominal head=${quote(head)}${strings('dependent', parts)}`;
}

function question(label, { word = 'What', reverse = false, id = 'clause', ...options } = {}) {
  const subject = reverse ? 'entity' : 'question';
  const object = reverse ? 'question' : 'entity';
  return circuit(
    clause(id, { subject, complements: [object], ...options }),
    nominal('question', word), nominal('entity', label),
  );
}

function goal(id, label, relation, source = 'clause') {
  return `@${id} plan.goal source=$${source} label=${quote(label)} relation=${relation}`;
}

const shorthand = {
  syntax: 'syntax_to_plan',
  refine: 'plan_refinement',
  lower: 'plan_to_tool',
  execute: 'tool_execution',
  select: 'result_to_reply',
  realize: 'realization',
};

family(shorthand.syntax, 'direct-description', ({ label }) => ({
  input: question(label),
  expected: goal('expected', label, 'description'),
}));

family(shorthand.syntax, 'person-interrogative', ({ person }) => ({
  input: question(person, { word: 'Who', verb: 'was' }),
  expected: goal('expected', person, 'description'),
}));

family(shorthand.syntax, 'coordinates-interrogative-case-fold', ({ label }) => ({
  input: question(label, { word: 'wHeRe', verb: 'are' }),
  expected: goal('expected', label, 'coordinates'),
}));

family(shorthand.syntax, 'reversed-subject-and-complement', ({ label }) => ({
  input: question(label, { word: 'what', reverse: true, verb: 'were', id: 'reordered.clause' }),
  expected: goal('expected', label, 'description', 'reordered.clause'),
}));

family(shorthand.syntax, 'unattached-nominal-and-wire-order', ({ label, person }) => ({
  input: circuit(nominal('unattached', person), question(label).split('\n').reverse()),
  expected: goal('expected', label, 'description'),
}));

family(shorthand.syntax, 'explicit-lexicon-extension', ({ label }) => ({
  input: circuit(question(label, { word: 'When' }), '@lex.when ground.lexeme word="when" relation=founded'),
  expected: goal('expected', label, 'founded'),
}));

for (const [name, options] of [
  ['negation', { negation: ['not'] }],
  ['modifier', { modifier: ['usually'] }],
  ['unsupported-verb', { verb: 'means' }],
  ['unsupported-interrogative', { word: 'How' }],
  ['declarative', { form: 'declarative' }],
  ['imperative', { form: 'imperative', verb: 'Name' }],
  ['missing-subject', { subject: null }],
  ['missing-complement', { complements: [] }],
  ['multiple-complements', { complements: ['entity', 'question'] }],
]) {
  family(shorthand.syntax, name, ({ label }) => ({ input: question(label, options), expected: '' }));
}

family(shorthand.syntax, 'multiple-clauses', ({ label }) => ({
  input: circuit(question(label), clause('second', { form: 'imperative', verb: 'Wait' })),
  expected: '',
}));

family(shorthand.syntax, 'additional-syntax-relation', ({ label }) => ({
  input: circuit(question(label), '@attachment syntax.relation from=$clause to=$entity marker="near"'),
  expected: '',
}));

family(shorthand.syntax, 'coordination', ({ label, person }) => ({
  input: circuit(
    clause('clause', { subject: 'question', complements: ['group'] }),
    nominal('question', 'What'), nominal('entity', label), nominal('person', person),
    '@group syntax.coordination conjunct=$entity conjunct=$person conjunction="and"',
  ),
  expected: '',
}));

function method(id, operation, limit, relation) {
  const scope = relation ? ` relation=${relation}` : '';
  return `@${id} plan.method operation=${operation} limit=${limit}${scope}`;
}

function step(id, label, relation, { source = 'goal', via = 'method.lookup', operation = 'lookup', limit = 8 } = {}) {
  return `@${id} plan.step goal=$${source} method=$${via} operation=${operation} label=${quote(label)} relation=${relation} limit=${limit}`;
}

function plan(label, relation) {
  return circuit(clause('clause'), goal('goal', label, relation));
}

function planningContext(label, relation) {
  return circuit(plan(label, relation), method('method.lookup', 'lookup', 8));
}

// Hold the goal and both eligible methods fixed. Change only the ordering policy.
family(shorthand.refine, 'method-preference-intervention', ({ omit, reverse, winner }) => ({
  withoutDefaults: omit ? ['preference.method.scoped'] : [],
  input: circuit(plan('Cedar marsh', 'area'), method('method.area', 'lookup', 2, 'area'),
    reverse ? '@preference.reverse plan.method_preference preferred=default over=scoped' : []),
  expected: winner ? step('expected', 'Cedar marsh', 'area', {
    via: winner, limit: winner === 'method.area' ? 2 : 8,
  }) : '',
}), [
  { id: 'installed-preference', winner: 'method.area' },
  { id: 'reversed-preference', omit: true, reverse: true, winner: 'method.lookup' },
  { id: 'no-ordering', omit: true },
  { id: 'opposing-preferences', reverse: true },
]);

family(shorthand.refine, 'single-goal-default-method', ({ label, relation }) => ({
  input: plan(label, relation),
  expected: step('expected', label, relation),
}));

family(shorthand.refine, 'renamed-goal-and-unrelated-source', ({ label, relation }) => ({
  input: circuit(
    goal('requested.goal', label, relation, 'main'), clause('unrelated', { form: 'fragment', verb: null }), clause('main'),
  ),
  expected: step('expected', label, relation, { source: 'requested.goal' }),
}));

family(shorthand.refine, 'multiple-goals', ({ label, person, relation }) => ({
  input: circuit(plan(label, relation), goal('second.goal', person, 'description')),
  expected: '',
}));

family(shorthand.refine, 'duplicate-meaning-distinct-goals', ({ label, relation }) => ({
  input: circuit(plan(label, relation), goal('second.goal', label, relation)),
  expected: '',
}));

family(shorthand.refine, 'multiple-methods', ({ label, relation }) => ({
  input: circuit(plan(label, relation), method('method.other', 'lookup', 4)),
  expected: '',
}));

family(shorthand.refine, 'matching-scope-overrides-default', ({ label, relation }) => ({
  input: circuit(plan(label, relation), method('method.scoped', 'lookup', 2, relation)),
  expected: step('expected', label, relation, { via: 'method.scoped', limit: 2 }),
}));

family(shorthand.refine, 'unmatched-scope-uses-default', ({ label, relation }) => ({
  input: circuit(plan(label, relation), method('method.other', 'lookup', 2, 'population')),
  expected: step('expected', label, relation),
}));

family(shorthand.refine, 'tied-matching-scopes-abstain', ({ label, relation }) => ({
  input: circuit(plan(label, relation), method('method.first', 'lookup', 2, relation), method('method.second', 'lookup', 4, relation)),
  expected: '',
}));

family(shorthand.refine, 'matching-scope-breaks-fallback-tie', ({ label, relation }) => ({
  input: circuit(
    method('method.first', 'lookup', 4), method('method.scoped', 'lookup', 2, relation), plan(label, relation),
  ),
  expected: step('expected', label, relation, { via: 'method.scoped', limit: 2 }),
}));

family(shorthand.refine, 'unsupported-method-operation-uses-default', ({ label, relation }) => ({
  input: circuit(plan(label, relation), method('method.other', 'summarize', 2, relation)),
  expected: step('expected', label, relation),
}));

family(shorthand.refine, 'empty-goal-set', () => ({ input: '', expected: '' }), [{ id: 'empty' }]);

function lookup(id, target) {
  return `@${id} tool.lookup input=$${target}`;
}

family(shorthand.lower, 'lookup-step', ({ label, relation }) => ({
  input: circuit(planningContext(label, relation), step('step', label, relation)),
  expected: lookup('expected', 'step'),
}));

family(shorthand.lower, 'unsupported-step-operation', ({ label, relation }) => ({
  input: circuit(
    plan(label, relation), method('method.other', 'summarize', 8),
    step('step', label, relation, { via: 'method.other', operation: 'summarize' }),
  ),
  expected: '',
}));

family(shorthand.lower, 'multiple-lookup-steps', ({ label, person, relation }) => ({
  input: circuit(
    planningContext(label, relation), goal('second.goal', person, 'description'),
    step('second.step', person, 'description', { source: 'second.goal' }), step('step', label, relation),
  ),
  expected: circuit(lookup('first', 'step'), lookup('second', 'second.step')),
}));

family(shorthand.lower, 'mixed-step-operations', ({ label, person, relation }) => ({
  input: circuit(
    planningContext(label, relation), goal('second.goal', person, 'description'), method('method.other', 'summarize', 8),
    step('other', person, 'description', { source: 'second.goal', via: 'method.other', operation: 'summarize' }),
    step('step', label, relation),
  ),
  expected: lookup('expected', 'step'),
}));

family(shorthand.lower, 'empty-step-set', () => ({ input: '', expected: '' }), [{ id: 'empty' }]);

function invocation(label, relation, limit = 8) {
  return circuit(
    plan(label, relation), method('method.lookup', 'lookup', limit),
    step('step', label, relation, { limit }), lookup('request', 'step'),
  );
}

function record(id, label, relation, value, source = 'fixture') {
  return `@${id} kb.record label=${quote(label)} relation=${relation} value=${quote(value)} source=${source} source_id=${quote('fixture:' + id)}`;
}

function result(id, status, label, relation, { evidence = [], value, term, target = 'step' } = {}) {
  return `@${id} tool.result status=${status} step=$${target} label=${quote(label)} relation=${relation}`
    + refs('evidence', evidence) + strings('value', value === undefined ? [] : [value])
    + strings('term', term === undefined ? [] : [term]);
}

function found(label, relation, value, evidence, ...records) {
  return circuit(result('expected', 'found', label, relation, { evidence, value }), records);
}

function noEvidence(status, label, relation) {
  return {
    expected: result('expected', status, label, relation),
    absent: { expected: ['value', 'evidence'] },
  };
}

family(shorthand.execute, 'one-matching-record', ({ label, relation, value }) => {
  const row = record('record.one', label, relation, value);
  return {
    input: invocation(label, relation),
    records: row,
    expected: found(label, relation, value, ['record.one'], row),
  };
});

family(shorthand.execute, 'normalized-label', ({ label, relation, value }) => {
  const query = `  ${label.toUpperCase().replaceAll(' ', '  ')}  `;
  const row = record('record.one', label.normalize('NFD'), relation, value);
  return {
    input: invocation(query, relation),
    records: row,
    expected: found(query, relation, value, ['record.one'], row),
  };
});

family(shorthand.execute, 'same-label-other-relation', ({ label, relation, value }) => {
  const row = record('record.match', label, relation, value);
  return {
    input: invocation(label, relation, 1),
    records: circuit(record('record.decoy', label, 'population', '2,000'), row),
    expected: found(label, relation, value, ['record.match'], row),
  };
});

family(shorthand.execute, 'related-name-is-not-a-match', ({ label, relation, value }) => ({
  input: invocation(label, relation),
  records: record('record.near', `Old ${label}`, relation, value),
  ...noEvidence('missing', label, relation),
}));

family(shorthand.execute, 'same-label-missing-relation', ({ label, relation }) => ({
  input: invocation(label, relation),
  records: record('record.other', label, 'population', '2,000'),
  ...noEvidence('missing', label, relation),
}));

family(shorthand.execute, 'duplicate-value-distinct-sources', ({ label, relation, value }) => {
  const first = record('record.a', label, relation, value);
  const second = record('record.b', label, relation, value, 'archive');
  return {
    input: invocation(label, relation, 2),
    records: circuit(second, first),
    expected: found(label, relation, value, ['record.a', 'record.b'], first, second),
  };
});

family(shorthand.execute, 'conflicting-values', ({ label, relation, value }) => {
  const first = record('record.a', label, relation, value);
  const second = record('record.b', label, relation, 'The survey was inconclusive.', 'archive');
  return {
    input: invocation(label, relation),
    records: circuit(second, first),
    expected: circuit(result('expected', 'ambiguous', label, relation, { evidence: ['record.a', 'record.b'] }), first, second),
    absent: { expected: ['value'] },
  };
});

family(shorthand.execute, 'limit-truncates-identical-values', ({ label, relation, value }) => {
  const first = record('record.a', label, relation, value);
  const second = record('record.b', label, relation, value);
  return {
    input: invocation(label, relation, 1),
    records: circuit(second, first),
    expected: circuit(result('expected', 'ambiguous', label, relation, { evidence: ['record.a'] }), first),
    absent: { expected: ['value'] },
  };
});

family(shorthand.execute, 'limit-upper-bound', ({ label, relation, value }) => {
  const row = record('record.one', label, relation, value);
  return {
    input: invocation(label, relation, 99),
    records: row,
    expected: found(label, relation, value, ['record.one'], row),
  };
});

family(shorthand.execute, 'unavailable-index', ({ label, relation }) => ({
  input: invocation(label, relation),
  storage: 'unavailable',
  ...noEvidence('unavailable', label, relation),
}));

family(shorthand.execute, 'empty-lookup-set', () => ({ input: '', expected: '' }), [{ id: 'empty' }]);

const replyTemplates = {
  found: 'template.value',
  missing: 'template.missing',
  ambiguous: 'template.ambiguity',
  unavailable: 'template.unavailable',
  unsupported: 'template.unsupported',
};

function render(id, source, template) {
  return `@${id} cnl.render input=$${source} input=$${template}`;
}

function turn(label) {
  return `@turn turn.input text=${quote(`What is ${label}?`)}`;
}

function template(id, status, pattern) {
  return `@${id} cnl.template status=${status} pattern=${quote(pattern)}`;
}

function resultContext(status, label, relation, value, person) {
  switch (status) {
    case 'found':
      return circuit(
        result('result', status, label, relation, { evidence: ['record.one'], value }),
        record('record.one', label, relation, value),
      );
    case 'ambiguous':
      return circuit(
        result('result', status, label, relation, { evidence: ['record.one', 'record.two'] }),
        record('record.one', label, relation, value),
        record('record.two', label, relation, `A conflicting entry from ${person}.`, 'archive'),
      );
    default:
      return result('result', status, label, relation);
  }
}

for (const status of ['found', 'missing', 'ambiguous', 'unavailable']) {
  family(shorthand.select, `select-${status}`, ({ label, relation, value, person }) => ({
    input: circuit(turn(label), invocation(label, relation), resultContext(status, label, relation, value, person)),
    expected: render('expected', 'result', replyTemplates[status]),
  }));
}

family(shorthand.select, 'unsupported-with-turn', ({ label }) => ({
  input: turn(label),
  expected: render('expected', 'turn', replyTemplates.unsupported),
}));

family(shorthand.select, 'unknown-status-suppresses-fallback', ({ label, relation }) => ({
  input: circuit(turn(label), invocation(label, relation), result('result', 'pending', label, relation)),
  expected: '',
}));

family(shorthand.select, 'explicit-additional-status-template', ({ label, relation }) => ({
  input: circuit(
    turn(label), invocation(label, relation), result('result', 'pending', label, relation),
    template('template.pending', 'pending', 'The index is preparing a response.'),
  ),
  expected: render('expected', 'result', 'template.pending'),
}));

family(shorthand.select, 'multiple-result-sources', ({ label, relation }) => ({
  input: circuit(
    turn(label), invocation(label, relation),
    result('second.result', 'unavailable', label, relation), result('first.result', 'missing', label, relation),
  ),
  expected: circuit(
    render('first', 'first.result', replyTemplates.missing),
    render('second', 'second.result', replyTemplates.unavailable),
  ),
}));

family(shorthand.select, 'empty-result-and-turn-set', () => ({ input: '', expected: '' }), [{ id: 'empty' }]);

// The native realization fixture must carry the selected template and the wires
// it references because the stage starts at cnl.render, after template selection.
const defaultTemplates = {
  found: '{value}',
  missing: 'I have no indexed {relation} for {label}.',
  ambiguous: 'I found several matches for {label}. Which one did you mean?',
  unavailable: 'The knowledge index is unavailable.',
  unsupported: 'I could not form a supported plan for this request.',
};

function realization(label, relation, value, person, status) {
  const selected = replyTemplates[status];
  const source = status === 'unsupported' ? 'turn' : 'result';
  const context = source === 'turn' ? turn(label)
    : circuit(invocation(label, relation), resultContext(status, label, relation, value, person));
  return circuit(context, template(selected, status, defaultTemplates[status]), render('request.render', source, selected));
}

function reply(id, text, status, source, selected) {
  return `@${id} chat.reply text=${quote(text)} result=${status} source=$${source} template=$${selected}`;
}

for (const [status, expectedText] of [
  ['found', ({ value }) => value],
  ['missing', ({ label, relation }) => `I have no indexed ${relation} for ${label}.`],
  ['ambiguous', ({ label }) => `I found several matches for ${label}. Which one did you mean?`],
  ['unavailable', () => 'The knowledge index is unavailable.'],
  ['unsupported', () => 'I could not form a supported plan for this request.'],
]) {
  family(shorthand.realize, `render-${status}`, (profile) => {
    const { label, relation, value, person } = profile;
    return {
      input: realization(label, relation, value, person, status),
      expected: reply('expected', expectedText(profile), status, status === 'unsupported' ? 'turn' : 'result', replyTemplates[status]),
    };
  });
}

family(shorthand.realize, 'repeated-placeholder-and-permuted-inputs', ({ label, relation }) => ({
  input: circuit(
    '@request.render cnl.render input=$template.custom input=$result',
    template('template.custom', 'missing', '[{label}] {relation} for [{label}]'),
    result('result', 'missing', label, relation),
    invocation(label, relation),
  ),
  expected: reply('expected', `[${label}] ${relation} for [${label}]`, 'missing', 'result', 'template.custom'),
}));

family(shorthand.realize, 'literal-braces-and-single-pass-substitution', ({ label, relation, value }) => {
  const literal = `${value} {label}`;
  return {
    input: circuit(
      invocation(label, relation), result('result', 'found', label, relation, { value: literal }),
      template('template.literal', 'found', '{value} [{UNBOUND}]'),
      render('request.render', 'result', 'template.literal'),
    ),
    expected: reply('expected', `${literal} [{UNBOUND}]`, 'found', 'result', 'template.literal'),
  };
});

family(shorthand.realize, 'turn-input-placeholder', ({ label }) => ({
  input: circuit(turn(label), template('template.turn', 'unsupported', 'Received: {text}'), render('request.render', 'turn', 'template.turn')),
  expected: reply('expected', `Received: What is ${label}?`, 'unsupported', 'turn', 'template.turn'),
}));

family(shorthand.realize, 'multiple-render-sources', ({ label, relation }) => ({
  input: circuit(
    invocation(label, relation), result('result', 'missing', label, relation), turn(label),
    template('template.custom', 'missing', 'Missing {label}.'),
    template('template.other', 'unsupported', 'Unsupported: {text}'),
    render('request.first', 'result', 'template.custom'), render('request.second', 'turn', 'template.other'),
  ),
  expected: circuit(
    reply('first', `Missing ${label}.`, 'missing', 'result', 'template.custom'),
    reply('second', `Unsupported: What is ${label}?`, 'unsupported', 'turn', 'template.other'),
  ),
}));

family(shorthand.realize, 'render-with-empty-text', ({ label }) => ({
  input: circuit(turn(label), template('template.empty', 'unsupported', ''), render('request.render', 'turn', 'template.empty')),
  expected: reply('expected', '', 'unsupported', 'turn', 'template.empty'),
  status: 'contract',
}));

family(shorthand.realize, 'empty-render-set', () => ({ input: '', expected: '', status: 'contract' }), [{ id: 'empty' }]);

function pairGoal(label, right, relation = 'description') {
  return goal('goal', label, relation) + strings('right_label', [right]);
}

function pairSyntax(left, right, { marker, conjunction = 'and', verb = 'Compare', extra = false, ...options } = {}) {
  return circuit(
    clause('clause', { form: 'imperative', verb, complements: [marker ? 'left' : 'group'], ...options }),
    nominal('left', left), nominal('right', right),
    extra ? nominal('extra', 'Mercury') : [],
    marker ? `@marker syntax.relation from=$clause to=$right attachment=ambiguous marker=${quote(marker)}`
      : `@group syntax.coordination conjunct=$left conjunct=$right${extra ? ' conjunct=$extra' : ''} conjunction=${quote(conjunction)}`,
  );
}

for (const [name, options] of [['coordination', {}], ['with-marker', { marker: 'wItH', verb: 'cOmPaRe' }]]) {
  family(shorthand.syntax, `pair-${name}`, ({ label, person }) => ({
    input: pairSyntax(label, person, options),
    expected: pairGoal(label, person),
  }));
}

for (const [name, options] of [
  ['other-verb', { verb: 'Contrast' }],
  ['other-conjunction', { conjunction: 'or' }],
  ['other-marker', { marker: 'near' }],
  ['third-operand', { extra: true }],
  ['explicit-criterion', { modifier: ['by mass'] }],
  ['negation', { negation: ['not'] }],
]) {
  family(shorthand.syntax, `pair-${name}`, ({ label, person }) => ({
    input: pairSyntax(label, person, options), expected: '',
  }));
}

function pair(id, { left = 'left', right = 'right', criterion } = {}) {
  return `@${id} plan.pair goal=$goal left=$${left} right=$${right}` + (criterion ? ` criterion=${criterion}` : '');
}

function pairSteps(label, right, relation, options) {
  return circuit(step('left', label, relation, options), step('right', right, relation, options), pair('pair'));
}

for (const [name, scoped] of [['fallback', false], ['scoped', true]]) {
  family(shorthand.refine, `pair-${name}`, ({ label, person, relation }) => ({
    input: circuit(clause('clause'), pairGoal(label, person, relation),
      method('method.scoped', 'lookup', 2, scoped ? relation : 'population')),
    expected: pairSteps(label, person, relation, scoped ? { via: 'method.scoped', limit: 2 } : {}),
  }));
}

family(shorthand.refine, 'pair-tied-scope', ({ label, person, relation }) => ({
  input: circuit(clause('clause'), pairGoal(label, person, relation),
    method('method.first', 'lookup', 2, relation), method('method.second', 'lookup', 4, relation)),
  expected: '',
}));

family(shorthand.refine, 'pair-competing-goal', ({ label, person, relation }) => ({
  input: circuit(clause('clause'), pairGoal(label, person, relation), goal('other.goal', person, relation)),
  expected: '',
}));

family(shorthand.refine, 'pair-same-label', ({ label, relation }) => ({
  input: circuit(clause('clause'), pairGoal(label, label, relation)),
  expected: pairSteps(label, label, relation),
}));

function pairContext(left, right, relation) {
  return circuit(clause('clause'), pairGoal(left, right, relation), method('method.lookup', 'lookup', 8),
    pairSteps(left, right, relation));
}

family(shorthand.lower, 'pair-lookups', ({ label, person, relation }) => ({
  input: pairContext(label, person, relation),
  expected: circuit(lookup('expected.left', 'left'), lookup('expected.right', 'right')),
}));

family(shorthand.execute, 'pair-unequal-evidence', ({ label, person, relation, value }) => {
  const otherValue = `The description was indexed for ${person}.`;
  const left = record('record.left', label, relation, value);
  const rightA = record('record.right.a', person, relation, otherValue);
  const rightB = record('record.right.b', person, relation, otherValue, 'archive');
  return {
    input: circuit(pairContext(label, person, relation), lookup('request.right', 'right'), lookup('request.left', 'left')),
    records: circuit(rightB, left, rightA, record('record.decoy', person, 'population', '200')),
    expected: circuit(left, rightA, rightB,
      result('expected.left', 'found', label, relation, { target: 'left', value, evidence: ['record.left'] }),
      result('expected.right', 'found', person, relation, { target: 'right', value: otherValue, evidence: ['record.right.a', 'record.right.b'] })),
  };
});

const pairMessages = {
  missing: 'I have no indexed result.',
  ambiguous: 'Several indexed matches were found. Which one did you mean?',
  unavailable: 'The knowledge index is unavailable.',
};

function comparison(id, left, right, leftValue, rightValue, rightStatus = 'found') {
  return `@${id} cnl.comparison status=${rightStatus === 'found' ? 'found' : 'incomplete'}`
    + ' pair=$pair left_result=$left.result right_result=$right.result'
    + ` left_label=${quote(left)} right_label=${quote(right)} left_status=found right_status=${rightStatus}`
    + ` left_value=${quote(leftValue)} right_value=${quote(rightValue)}`;
}

for (const status of ['found', ...Object.keys(pairMessages)]) {
  family(shorthand.select, `pair-${status}`, ({ label, person, relation, value }) => {
    const otherValue = `Indexed for ${person}.`;
    const left = record('record.left', label, relation, value);
    const right = record('record.right', person, relation, otherValue);
    const conflict = record('record.conflict', person, relation, 'Conflicting entry.', 'archive');
    const evidence = { found: ['record.right'], ambiguous: ['record.conflict', 'record.right'] }[status];
    const selected = status === 'found' ? 'template.comparison.found' : 'template.comparison.incomplete';
    return {
      input: circuit(turn(label), pairContext(label, person, relation), left,
        status === 'found' || status === 'ambiguous' ? right : [], status === 'ambiguous' ? conflict : [],
        result('right.result', status, person, relation, { target: 'right', evidence, value: status === 'found' ? otherValue : undefined }),
        result('left.result', 'found', label, relation, { target: 'left', evidence: ['record.left'], value })),
      expected: circuit(comparison('expected.comparison', label, person, value, pairMessages[status] ?? otherValue, status),
        render('expected.render', 'expected.comparison', selected)),
    };
  });
}

family(shorthand.select, 'pair-unrelated-result-cannot-replace-right', ({ label, person, relation }) => ({
  input: circuit(turn(label), pairContext(label, person, relation), step('other', person, relation),
    result('left.result', 'missing', label, relation, { target: 'left' }),
    result('other.result', 'unavailable', person, relation, { target: 'other' })),
  expected: '',
}));

family(shorthand.realize, 'pair-values-are-literal', ({ label, person, relation, value }) => {
  const leftValue = `${value} {right_value}`;
  const rightValue = pairMessages.missing;
  const selected = 'template.comparison.incomplete';
  return {
    input: circuit(pairContext(label, person, relation),
      record('record.left', label, relation, leftValue),
      result('left.result', 'found', label, relation, { target: 'left', value: leftValue, evidence: ['record.left'] }),
      result('right.result', 'missing', person, relation, { target: 'right' }),
      comparison('comparison', label, person, leftValue, rightValue, 'missing'),
      template(selected, 'incomplete', '{left_label}: {left_value}\n{right_label}: {right_value}'),
      render('request.render', 'comparison', selected)),
    expected: reply('expected', `${label}: ${leftValue}\n${person}: ${rightValue}`, 'incomplete', 'comparison', selected),
  };
});

// Fictional entities allow testing the graph independently of any downloaded knowledge pack.
const namespace = 'http://www.wikidata.org/entity/';
const property = 'http://www.wikidata.org/prop/direct/';
const placePair = {
  id: 'places', left: 'Alder Crossing', right: 'Birch Landing',
  criterion: 'country', predicate: property + 'P17',
};
const personPair = {
  id: 'people', left: 'Mira Vale', right: 'Julian Reed',
  criterion: 'birthplace', predicate: property + 'P19',
};

function criterionGoal({ left, right, criterion }) {
  return pairGoal(left, right, criterion) + ` criterion=${criterion}`;
}

function criterionSyntax({ left, right, criterion }, options) {
  return circuit(pairSyntax(left, right, options),
    '@qualifier syntax.relation from=$clause to=$criterion marker="by"', nominal('criterion', criterion));
}

const undeclared = { ...placePair, id: 'undeclared', criterion: 'elevation' };
family(shorthand.syntax, 'criterion-pair', (profile) => ({
  input: criterionSyntax(profile, profile.id === 'people' ? { marker: 'with' } : {}),
  expected: criterionGoal(profile),
}), [placePair, personPair]);
family(shorthand.syntax, 'undeclared-criterion', (profile) => ({
  input: criterionSyntax(profile), expected: '',
}), [undeclared]);

function criterionPlan(profile) {
  return circuit(clause('clause', { form: 'imperative', verb: 'Compare' }), criterionGoal(profile));
}

function graphParameters({ predicate }) {
  return strings('predicate', [predicate]) + strings('subject_namespace', [namespace]);
}

function graphSteps(profile) {
  const { left, right, criterion } = profile;
  const options = { operation: 'graph_lookup', via: `method.graph.${criterion}` };
  return circuit(
    step('left', left, criterion, options) + graphParameters(profile),
    step('right', right, criterion, options) + graphParameters(profile),
    pair('pair', { criterion }),
  );
}

family(shorthand.refine, 'criterion-pair', (profile) => ({
  input: criterionPlan(profile), expected: graphSteps(profile),
}), [placePair, personPair]);
family(shorthand.refine, 'criterion-without-graph-method', (profile) => ({
  input: criterionPlan(profile), expected: '',
}), [undeclared]);

function graphContext(profile) {
  return circuit(criterionPlan(profile),
    method(`method.graph.${profile.criterion}`, 'graph_lookup', 8, profile.criterion) + graphParameters(profile),
    graphSteps(profile));
}

function graphLookup(id, target) {
  return `@${id} tool.graph_lookup input=$${target}`;
}

family(shorthand.lower, 'criterion-pair', (profile) => ({
  input: graphContext(profile),
  expected: circuit(graphLookup('expected.left', 'left'), graphLookup('expected.right', 'right')),
}), [placePair]);

const leftEntity = namespace + 'Q900000001';
const rightEntity = namespace + 'Q900000002';
const firstCountry = 'urn:fixture:country:first';
const secondCountry = 'urn:fixture:country:second';

function graphEdge(id, subject, predicate, object, source = 'fixture') {
  return `@${id} kb.edge subject=${quote(subject)} predicate=${quote(predicate)} object=${quote(object)} source=${source} source_id=${quote('fixture:' + id)}`;
}

function graphLabel(id, term, text, preferred = false) {
  return `@${id} kb.label term=${quote(term)} text=${quote(text)} source=fixture source_id=${quote('fixture:' + id)} preferred=${preferred}`;
}

const leftEdge = graphEdge('edge.left', leftEntity, placePair.predicate, firstCountry);
const leftDuplicate = graphEdge('edge.left.archive', leftEntity, placePair.predicate, firstCountry, 'archive');
const graphLabels = circuit(
  graphLabel('label.left', leftEntity, placePair.left),
  graphLabel('label.right', rightEntity, placePair.right),
  graphLabel('label.first', firstCountry, 'Cedar Republic', true),
  graphLabel('label.first.alias', firstCountry, 'Cedar'),
  graphLabel('label.second', secondCountry, 'Rowan Republic', true),
);
const graphProfiles = [
  { ...placePair, id: 'same', outcome: 'SAME', rightTerm: firstCountry, rightValue: 'Cedar Republic' },
  { ...placePair, id: 'different', outcome: 'DIFFERENT', rightTerm: secondCountry, rightValue: 'Rowan Republic' },
  { ...placePair, id: 'missing', outcome: 'INCOMPLETE', rightValue: pairMessages.missing },
];

function graphResults({ left, right, criterion, rightTerm, rightValue }) {
  return circuit(
    result('left.result', 'found', left, criterion, {
      target: 'left', term: firstCountry, value: 'Cedar Republic', evidence: ['edge.left', 'edge.left.archive'],
    }),
    result('right.result', rightTerm ? 'found' : 'missing', right, criterion, {
      target: 'right', term: rightTerm, value: rightTerm ? rightValue : undefined,
      evidence: rightTerm ? ['edge.right'] : [],
    }),
  );
}

function graphEvidence({ predicate, rightTerm }) {
  return circuit(leftEdge, leftDuplicate, rightTerm ? graphEdge('edge.right', rightEntity, predicate, rightTerm) : []);
}

family(shorthand.execute, 'criterion-graph-evidence', (profile) => ({
  input: circuit(graphContext(profile), graphLookup('request.right', 'right'), graphLookup('request.left', 'left')),
  graph: circuit(graphLabels, graphEvidence(profile), graphEdge('edge.decoy', rightEntity, property + 'P19', firstCountry)),
  expected: circuit(graphEvidence(profile), graphResults(profile)),
  absent: profile.rightTerm ? {} : { 'right.result': ['term', 'value', 'evidence'] },
}), [graphProfiles[1], graphProfiles[2]]);

function graphComparison(profile) {
  const { left, right, criterion, outcome, rightTerm, rightValue } = profile;
  return comparison('comparison', left, right, 'Cedar Republic', rightValue, rightTerm ? 'found' : 'missing')
    + ` criterion=${criterion} outcome=${outcome}`;
}

const graphTemplate = ({ id }) => `template.criterion_comparison.${id === 'missing' ? 'incomplete' : id}`;
const graphReplyContext = (profile) => circuit(graphContext(profile), graphEvidence(profile), graphResults(profile));

family(shorthand.select, 'criterion-graph-outcome', (profile) => ({
  input: graphReplyContext(profile),
  expected: circuit(graphComparison(profile), render('expected', 'comparison', graphTemplate(profile))),
}), graphProfiles);

family(shorthand.realize, 'criterion-graph-outcome', (profile) => {
  const { id, left, right, outcome, rightValue } = profile;
  const selected = graphTemplate(profile);
  const status = id === 'missing' ? 'incomplete' : 'found';
  const pattern = {
    same: 'The {criterion} is the same.\n{left_label}: {left_value}\n{right_label}: {right_value}',
    different: 'The {criterion} is different.\n{left_label}: {left_value}\n{right_label}: {right_value}',
    missing: 'I could not complete the {criterion} comparison.\n{left_label} ({left_status}): {left_value}\n{right_label} ({right_status}): {right_value}',
  }[id];
  const text = {
    same: `The country is the same.\n${left}: Cedar Republic\n${right}: ${rightValue}`,
    different: `The country is different.\n${left}: Cedar Republic\n${right}: ${rightValue}`,
    missing: `I could not complete the country comparison.\n${left} (found): Cedar Republic\n${right} (missing): I have no indexed result.`,
  }[id];
  return {
    input: circuit(graphReplyContext(profile), graphComparison(profile),
      template(selected, status, pattern) + ` scope=criterion_comparison outcome=${outcome}`,
      render('request.render', 'comparison', selected)),
    expected: reply('expected', text, status, 'comparison', selected),
  };
}, graphProfiles);

export const cases = [...answerObligationCases, ...directiveRelationCases, ...examples, ...computationCases, ...actionApplicationCases, ...sourceFormCases, ...transferCases, ...artifactCases, ...propertyCases, ...nominalReferenceCases, ...descriptionCases, ...labelCases, ...focusCases, ...extractCases, ...suppliedDirectiveCases, ...suppliedNominalOperationCases, ...suppliedSelectorAuditCases, ...stateSpaceCases, ...storyRealizationCases, ...graphPathCases, ...fictionGroundingCases, ...unplannedBoundCases, ...outputBoundCases, ...boundedDescriptionCases, ...sourceExcerptCases, ...spanEditCases, ...editSourceCases, ...documentGroundingCases, ...documentComposeCases, ...editPipelineCases, ...concisionCases, ...reshapeCases, ...reshapePlanningCases, ...fieldCompareCases, ...claimCases, ...claimPipelineCases, ...semanticReferenceCases, ...artifactRevisionCases];
