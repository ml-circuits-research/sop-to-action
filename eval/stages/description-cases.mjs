import { attrFirst, formatSop } from '../../src/core/sop.mjs';
import { lexicalSpans } from '../../src/nlu/lexical-spans.mjs';

const quote = JSON.stringify;
const circuit = (...lines) => lines.flat().join('\n');
const descriptionCases = [];

function example(family, name, text, syntax, expected = '') {
  descriptionCases.push({
    id: ['syntax_to_plan', family, name].join('/'),
    stage: 'syntax_to_plan',
    family,
    input: circuit('@turn turn.input text=' + quote(text), syntax),
    expected,
  });
}

function clause(verb, object, fields = '') {
  return '@request syntax.clause form=imperative verb=' + quote(verb)
    + (object ? ' complement=$' + object : '') + fields;
}

function nominal(id, ...words) {
  const head = words.pop();
  return '@' + id + ' syntax.nominal head=' + quote(head) + words.map((word) => ' dependent=' + quote(word)).join('');
}

function attachment(id, marker, from, to, fields = '') {
  return '@' + id + ' syntax.relation marker=' + quote(marker) + ' from=$' + from + ' to=$' + to + fields;
}

const definition = (label) => '@goal plan.goal source=$request relation=kind_definition label=' + quote(label);
const description = (label) => '@goal plan.goal source=$request relation=description label=' + quote(label);
const direct = (verb, ...words) => circuit(clause(verb, 'subject'), nominal('subject', ...words));
const about = (verb, words, recipient) => circuit(
  clause(verb, recipient ? 'recipient' : undefined),
  recipient ? nominal('recipient', recipient) : [],
  nominal('subject', ...words),
  attachment('about', 'about', 'request', 'subject'),
);
const meaning = (verb, marker, noun, words) => circuit(
  clause(verb, 'wrapper'),
  nominal('wrapper', marker, noun),
  nominal('subject', ...words),
  attachment('of', 'of', 'wrapper', 'subject'),
);

example('description-frames', 'direct-nominal-geology',
  'Describe plate tectonics.', direct('Describe', 'plate', 'tectonics'), description('plate tectonics'));
example('description-frames', 'direct-nominal-preserves-article-and-case',
  'Describe the Great Barrier Reef.', direct('Describe', 'the', 'Great', 'Barrier', 'Reef'), description('the Great Barrier Reef'));
example('description-frames', 'polite-directive',
  'Please describe rain shadows.', circuit(clause('describe', 'subject', ' discourse="Please"'),
    nominal('subject', 'rain', 'shadows')), description('rain shadows'));
example('description-frames', 'about-without-recipient',
  'Talk about tidal flats.', about('Talk', ['tidal', 'flats']), description('tidal flats'));
example('description-frames', 'about-with-recipient',
  'Tell me about animal migration.', about('Tell', ['animal', 'migration'], 'me'), description('animal migration'));
example('description-frames', 'explicit-definition',
  'Give a definition of permafrost.', meaning('Give', 'a', 'definition', ['permafrost']), definition('permafrost'));
example('description-frames', 'explicit-meaning-preserves-term-article',
  'Explain the meaning of the greenhouse effect.',
  meaning('Explain', 'the', 'meaning', ['the', 'greenhouse', 'effect']),
  circuit(definition('the greenhouse effect'),
    '@alt plan.label_alternative goal=$goal nominal=$subject article="the" label="greenhouse effect"'));

example('description-wrappers', 'provide-brief-description',
  'Provide a brief description of permafrost.',
  circuit(clause('Provide', 'wrapper'), nominal('wrapper', 'a', 'brief', 'description'),
    nominal('subject', 'permafrost'), attachment('of', 'of', 'wrapper', 'subject')),
  circuit(
    '@goal plan.artifact_goal source=$request object=$wrapper artifact=description',
    '@bound plan.output_bound goal=$goal source=$wrapper unit=sentence min=1 max=2 policy=$description.length_brief',
    '@binding plan.description_subject goal=$goal source=$subject label="permafrost"',
  ));
example('description-wrappers', 'give-definition-with-recipient',
  'Give me a definition of permafrost.',
  circuit('@request syntax.clause form=imperative verb="Give" complement=$recipient complement=$wrapper',
    nominal('recipient', 'me'), nominal('wrapper', 'a', 'definition'), nominal('subject', 'permafrost'),
    attachment('of', 'of', 'wrapper', 'subject')), definition('permafrost'));
example('description-wrappers', 'extended-definition-remains-unresolved',
  'Provide me with the extended definition of permafrost.',
  circuit(clause('Provide', 'recipient'), nominal('recipient', 'me'),
    nominal('wrapper', 'the', 'extended', 'definition'), nominal('subject', 'permafrost'),
    attachment('with', 'with', 'request', 'wrapper'), attachment('of', 'of', 'wrapper', 'subject')));
example('description-wrappers', 'summary-requires-a-source',
  'Provide a summary of permafrost.', meaning('Provide', 'a', 'summary', ['permafrost']));

const qualified = circuit(
  direct('Describe', 'the', 'history'),
  nominal('qualifier', 'steam', 'engines'),
  attachment('qualification', 'of', 'subject', 'qualifier'),
);
export function qualifiedReading(text, syntax, { label, governor, role, nominals, relations }) {
  const spans = lexicalSpans('turn', text, syntax);
  const sources = new Set([...nominals, ...relations]);
  const parts = spans.filter(span => sources.has(attrFirst(span, 'source')))
    .sort((a, b) => Number(attrFirst(a, 'first')) - Number(attrFirst(b, 'first')));
  const refs = (key, ids) => ids.map(id => ' ' + key + '=$' + id).join('');
  return circuit(syntax, formatSop(spans),
    '@fixture.topic_policy sem.nominal_phrase_policy marker="of" marker="from" gap=" "',
    '@fixture.topic sem.nominal_phrase turn=$turn root=$' + nominals[0] + ' governor=$' + governor + ' role=' + role
      + ' policy=$fixture.topic_policy' + refs('nominal', nominals) + refs('relation', relations) + refs('span', parts.map(({ id }) => id))
      + ' start=' + attrFirst(parts[0], 'start') + ' end=' + attrFirst(parts.at(-1), 'end') + ' text=' + quote(label));
}
const qualifiedText = 'Describe the history of steam engines.';
example('description-qualifications', 'nominal-owned-qualification',
  qualifiedText, qualifiedReading(qualifiedText, qualified, { label: 'the history of steam engines',
    governor: 'request', role: 'complement', nominals: ['subject', 'qualifier'], relations: ['qualification'] }),
  description('the history of steam engines') + ' topic_phrase=$fixture.topic');
const aboutQualificationText = 'Tell me about the origins of the Silk Road.';
const aboutQualification = circuit(about('Tell', ['the', 'origins'], 'me'), nominal('qualifier', 'the', 'Silk', 'Road'),
  attachment('qualification', 'of', 'subject', 'qualifier'));
const aboutQualifiedReading = qualifiedReading(aboutQualificationText, aboutQualification, { label: 'the origins of the Silk Road',
  governor: 'about', role: 'relation_target', nominals: ['subject', 'qualifier'], relations: ['qualification'] });
example('description-qualifications', 'about-and-one-nominal-qualification',
  aboutQualificationText, aboutQualifiedReading,
  description('the origins of the Silk Road') + ' topic_phrase=$fixture.topic');
example('description-qualifications', 'wrong-governor-cannot-license-body',
  aboutQualificationText, aboutQualifiedReading.replace('governor=$about role=relation_target', 'governor=$request role=complement'));
example('description-qualifications', 'unaccounted-constituent-cannot-use-surface-sequence',
  aboutQualificationText, aboutQualification);

const nestedText = 'Could you describe the instruments of voyages of Zheng He?';
const nested = circuit(
  '@request syntax.clause form=interrogative verb="describe" auxiliary="Could" subject=$actor complement=$subject',
  nominal('actor', 'you'), nominal('subject', 'the', 'instruments'), nominal('voyages', 'voyages'), nominal('explorer', 'Zheng', 'He'),
  attachment('outer_of', 'of', 'subject', 'voyages'), attachment('of', 'of', 'voyages', 'explorer'));
example('description-qualifications', 'modal-with-owned-nested-of-phrases',
  nestedText, qualifiedReading(nestedText, nested, { label: 'the instruments of voyages of Zheng He',
    governor: 'request', role: 'complement', nominals: ['subject', 'voyages', 'explorer'], relations: ['outer_of', 'of'] }),
  description('the instruments of voyages of Zheng He') + ' topic_phrase=$fixture.topic');

const extraLanguageText = 'Describe the history of steam engines in German.';
const extraLanguage = circuit(qualified, nominal('language', 'German'), attachment('in', 'in', 'subject', 'language'));
example('description-qualifications', 'nominal-language-edge-is-not-a-topic',
  extraLanguageText, qualifiedReading(extraLanguageText, extraLanguage, { label: 'the history of steam engines in German',
    governor: 'request', role: 'complement', nominals: ['subject', 'qualifier', 'language'], relations: ['qualification', 'in'] }),
  '@pending ground.description_place_request source=$request phrase=$fixture.topic edge=$in label="the history of steam engines in German"');

const fromText = 'Describe the history of steam engines from Reuters.';
const fromSyntax = circuit(qualified, nominal('publisher', 'Reuters'), attachment('from', 'from', 'subject', 'publisher'));
example('description-qualifications', 'reserves-from-with-an-aligned-constituent',
  fromText, qualifiedReading(fromText, fromSyntax, { label: 'the history of steam engines from Reuters',
    governor: 'request', role: 'complement', nominals: ['subject', 'qualifier', 'publisher'], relations: ['qualification', 'from'] }));
example('description-qualifications', 'exact-format-obligation',
  'Describe photosynthesis in two sentences.',
  circuit(direct('Describe', 'photosynthesis'), nominal('format', 'two', 'sentences'),
    attachment('format.link', 'in', 'subject', 'format')),
  circuit(
    '@goal plan.artifact_goal source=$request object=$subject artifact=description',
    '@bound plan.output_bound goal=$goal source=$format unit=sentence min=2 max=2',
    '@binding plan.description_subject goal=$goal source=$subject label="photosynthesis"',
  ));
example('description-qualifications', 'reject-uncertain-location-attachment',
  'Describe coral bleaching in shallow waters.',
  circuit(direct('Describe', 'coral', 'bleaching'), nominal('location', 'shallow', 'waters'),
    attachment('location.link', 'in', 'subject', 'location')));
example('description-qualifications', 'reject-second-qualification',
  'Describe the history of steam engines in Britain.',
  circuit(qualified, nominal('where', 'Britain'), attachment('where.link', 'in', 'subject', 'where')));

example('description-boundaries', 'additional-action',
  'Describe Mars and draft a checklist.',
  circuit(direct('Describe', 'Mars'), '@extra syntax.clause form=imperative verb="draft" complement=$object',
    nominal('object', 'a', 'checklist'), '@both syntax.coordination conjunction="and" conjunct=$request conjunct=$extra'));
example('description-boundaries', 'quoted-directive',
  '“Describe a mirage.”', direct('Describe', 'a', 'mirage'));
example('description-boundaries', 'reported-directive',
  'She said: Describe a mirage.',
  circuit(direct('Describe', 'a', 'mirage'), '@report syntax.clause form=declarative verb="said"',
    '@reported syntax.relation from=$report to=$request'));
example('description-boundaries', 'negated-directive',
  'Do not describe nickel.',
  circuit(clause('describe', 'subject', ' auxiliary="do" negation="not"'), nominal('subject', 'nickel')));
example('description-boundaries', 'additional-output-modifier',
  'Describe zinc briefly.', circuit(clause('Describe', 'subject', ' modifier="briefly"'), nominal('subject', 'zinc')));
example('description-boundaries', 'referent-depends-on-user',
  'Tell me about my hometown.', about('Tell', ['my', 'hometown'], 'me'));
example('description-boundaries', 'indefinite-define-could-mean-author',
  'Define a function.', direct('Define', 'a', 'function'));
example('description-boundaries', 'causal-explanation',
  'Explain the causes of volcanic eruptions.',
  meaning('Explain', 'the', 'causes', ['volcanic', 'eruptions']));
example('description-boundaries', 'procedural-explanation',
  'Explain how to replace the filter.',
  circuit(clause('Explain'), '@embedded syntax.clause form=nonfinite verb="replace" modifier="how"',
    '@link syntax.relation from=$request to=$embedded'));
example('description-boundaries', 'folded-comparator-is-not-a-description',
  'Describe Python vs Ruby.', direct('Describe', 'Python vs Ruby'));
example('description-boundaries', 'tell-a-story-is-not-tell-me-about',
  'Tell a story about a rhino.',
  circuit(direct('Tell', 'a', 'story'), nominal('character', 'a', 'rhino'),
    attachment('about', 'about', 'subject', 'character')),
  circuit(
    '@goal plan.artifact_goal source=$request object=$subject artifact=story topic="a rhino" topic_source=$character',
    '@role_probe ground.path_result status=path_missing',
  ));
example('description-boundaries', 'comparison-keeps-the-pair-plan',
  'Compare Python and Ruby.',
  circuit(clause('Compare', 'pair'), nominal('left', 'Python'), nominal('right', 'Ruby'),
    '@pair syntax.coordination conjunction="and" conjunct=$left conjunct=$right'),
  '@goal plan.goal source=$request relation=description label="Python" right_label="Ruby"');
example('description-boundaries', 'creation-keeps-the-artifact-plan',
  'Create an outline about sea ice.',
  circuit(clause('Create', 'object'), nominal('object', 'an', 'outline'), nominal('subject', 'sea', 'ice'),
    attachment('about', 'about', 'object', 'subject')),
  '@goal plan.artifact_goal source=$request object=$object artifact=outline topic="sea ice" topic_source=$subject');

const definitionQuestionText = 'What does tidal range mean?';
const definitionQuestion = circuit(
  '@request syntax.clause form=interrogative verb="mean" auxiliary="does" subject=$subject complement=$question',
  '@question syntax.nominal head="What"',
  '@subject syntax.nominal dependent="tidal" head="range"',
  '@phrase_policy sem.nominal_phrase_policy marker="of" gap=" "',
  '@phrase sem.nominal_phrase turn=$turn root=$subject governor=$request role=subject policy=$phrase_policy nominal=$subject span=$span.tidal span=$span.range start=10 end=21 text="tidal range"',
  '@span.what turn.lexical_span turn=$turn source=$question field=head occurrence=1 first=0 last=0 start=0 end=4 text="What"',
  '@span.does turn.lexical_span turn=$turn source=$request field=auxiliary occurrence=1 first=1 last=1 start=5 end=9 text="does"',
  '@span.tidal turn.lexical_span turn=$turn source=$subject field=dependent occurrence=1 first=2 last=2 start=10 end=15 text="tidal"',
  '@span.range turn.lexical_span turn=$turn source=$subject field=head occurrence=1 first=3 last=3 start=16 end=21 text="range"',
  '@span.mean turn.lexical_span turn=$turn source=$request field=verb occurrence=1 first=4 last=4 start=22 end=26 text="mean"',
);

example('definition-question', 'lowers-the-evidenced-subject',
  definitionQuestionText, definitionQuestion, definition('tidal range'));
example('definition-question', 'rejects-misaligned-constituent',
  definitionQuestionText, definitionQuestion.replace('first=3 last=3', 'first=3 last=2'));
example('definition-question', 'rejects-unaccounted-trailing-format',
  definitionQuestionText + ' Reply in eight words.', definitionQuestion);

export { descriptionCases };
