const fictionGroundingCases = [];
const quote = JSON.stringify;
const join = (...lines) => lines.flat().join('\n');

function example(name, text, syntax, expected = '', absent) {
  const family = 'fiction-grounding';
  fictionGroundingCases.push({
    id: ['syntax_to_plan', family, name].join('/'), stage: 'syntax_to_plan', family,
    input: join('@turn.input turn.input text=' + quote(text), syntax),
    expected, ...(absent && { absent }),
  });
}

const nominal = (id, head, dependents = []) => '@' + id + ' syntax.nominal head=' + quote(head)
  + dependents.map((dependent) => ' dependent=' + quote(dependent)).join('');
const request = (verb, recipient) => '@request syntax.clause form=imperative verb=' + quote(verb)
  + (recipient ? ' complement=$listener' : '') + ' complement=$object';

function named({ verb, size, role, roleWords, name, naming = 'named', attached = 'object', receiver = false }) {
  return join(
    request(verb, receiver),
    receiver ? nominal('listener', 'me') : [],
    nominal('object', 'story', ['a', size]),
    nominal('topic', role, roleWords),
    '@about syntax.relation marker="about" from=$' + attached + ' to=$topic'
      + (attached === 'request' ? ' attachment=ambiguous' : ''),
    '@name.clause syntax.clause form=nonfinite verb=' + quote(naming) + ' complement=$name',
    nominal('name', name),
    '@name.link syntax.relation from=$topic to=$name.clause',
  );
}

const goal = (topic, { count, size, name } = {}) =>
  '@goal plan.artifact_goal source=$request object=$object artifact=story'
  + (topic ? ' topic=' + quote(topic) + ' topic_source=$topic' : '')
  + (count ? ' count=' + count : '') + (size ? ' size=brief' : '')
  + (name ? ' name_source=$name' : '');
const actor = (domain, display, role) => '@actor plan.actor_binding goal=$goal domain=' + domain
  + ' actor=' + quote(display) + (role ? ' role=' + quote(role) : '');

// The next three forms mirror BrainVSS's first admitted graphs for these requests.
example('juh-trait-and-naming', 'make a little story about a nice person named Juh',
  named({ verb: 'make', size: 'little', role: 'person', roleWords: ['a', 'nice'], name: 'Juh' }),
  join(goal('a nice person', { count: 1, size: true, name: true }), actor('named_character', 'Juh', 'a nice person')));
example('bibil-explicit-hero-role', 'Make a small story about an hero called Bibil',
  named({ verb: 'Make', size: 'small', role: 'hero', roleWords: ['an'], name: 'Bibil', naming: 'called' }),
  join(goal('an hero', { count: 1, size: true, name: true }), actor('named_character', 'Bibil', 'a hero')));
example('orin-trait-with-simple-attachment', 'Write a short story about a kind person named Orin.',
  named({ verb: 'Write', size: 'short', role: 'person', roleWords: ['a', 'kind'], name: 'Orin', attached: 'request' }),
  join(goal('a kind person', { count: 1, size: true, name: true }), actor('named_character', 'Orin', 'a kind person')));

example('unresolved-attachment-with-recipient', 'Tell me a little story about a nice person named Juh.',
  named({ verb: 'Tell', size: 'little', role: 'person', roleWords: ['a', 'nice'], name: 'Juh',
    attached: 'request', receiver: true }));

function ordinaryTopic(owner, { receiver = false, ambiguous = false } = {}) {
  return join(
    request('Tell', receiver),
    receiver ? nominal('listener', 'me') : [],
    nominal('object', 'story', ['a']),
    nominal('topic', 'rabbits'),
    '@about syntax.relation marker="about" from=$' + owner + ' to=$topic'
      + (ambiguous ? ' attachment=ambiguous' : ''),
  );
}

example('ordinary-sole-object-licenses-ambiguous-clause', 'Tell a story about rabbits.',
  ordinaryTopic('request', { ambiguous: true }),
  join(goal('rabbits'), actor('burrower', 'The rabbits')));

example('ordinary-ambiguous-dative-does-not-bind-topic', 'Tell me a story about rabbits.',
  ordinaryTopic('request', { receiver: true, ambiguous: true }));

example('ordinary-explicit-object-permits-recipient', 'Tell me a story about rabbits.',
  ordinaryTopic('object', { receiver: true }),
  join(goal('rabbits'), actor('burrower', 'The rabbits')));

example('ordinary-participant-cannot-own-topic', 'Tell me a story about rabbits.',
  ordinaryTopic('listener', { receiver: true }));

example('ordinary-participant-cannot-be-topic', 'Tell me a story about me.',
  join(request('Tell', true), nominal('listener', 'me'), nominal('object', 'story', ['a']),
    '@about syntax.relation marker="about" from=$object to=$listener'));

example('plural-actor-preserved', 'Tell me a short story about rabbits.',
  join(request('Tell', true), nominal('listener', 'me'), nominal('object', 'story', ['a', 'short']),
    '@about syntax.relation marker="about" from=$object to=$topic', nominal('topic', 'rabbits')),
  join(goal('rabbits', { count: 1, size: true }), actor('burrower', 'The rabbits')),
  { actor: ['role'] });

example('prepare-plural-keeps-count-without-binding-a-single-story', 'Prepare two stories about rabbits.',
  join(request('Prepare'), nominal('object', 'stories', ['two']), '@about syntax.relation marker="about" from=$object to=$topic',
    nominal('topic', 'rabbits')), goal('rabbits', { count: 2 }), { goal: ['size', 'name_source'] });

example('plural-tale-vocabulary-retains-count', 'Prepare three tales.',
  join(request('Prepare'), nominal('object', 'tales', ['three'])), goal(undefined, { count: 3 }),
  { goal: ['topic', 'topic_source', 'name_source', 'size'] });

example('bare-plural-does-not-invent-count', 'Write stories.',
  join(request('Write'), nominal('object', 'stories')), goal(), { goal: ['count', 'size', 'name_source'] });

example('unsupported-story-modifier', 'Write a short horror story about rabbits.',
  join(request('Write'), nominal('object', 'story', ['a', 'short', 'horror']),
    '@about syntax.relation marker="about" from=$object to=$topic', nominal('topic', 'rabbits')));

example('unsupported-named-trait-keeps-artifact-without-actor', 'Write a short story about a cruel person named Tavi.',
  named({ verb: 'Write', size: 'short', role: 'person', roleWords: ['a', 'cruel'], name: 'Tavi' }),
  goal('a cruel person', { count: 1, size: true, name: true }));

export { fictionGroundingCases };
