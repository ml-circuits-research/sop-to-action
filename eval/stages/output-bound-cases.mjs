const outputBoundCases = [];
const quote = JSON.stringify;
const join = (...lines) => lines.flat().join('\n');

function example(name, text, syntax, expected = '') {
  const stage = 'syntax_to_plan';
  const family = 'artifact-output-bound';
  outputBoundCases.push({
    id: [stage, family, name].join('/'), stage, family,
    input: join('@turn.input turn.input text=' + quote(text), syntax), expected,
  });
}

const nominal = (id, head, dependents = []) => '@' + id + ' syntax.nominal head=' + quote(head)
  + dependents.map((word) => ' dependent=' + quote(word)).join('');
const request = (verb = 'Write', receiver = false) => '@request syntax.clause form=imperative verb=' + quote(verb)
  + (receiver ? ' complement=$listener' : '') + ' complement=$artifact';
const about = '@about syntax.relation marker="about" from=$artifact to=$topic';
const count = (from = 'request', ambiguous = false) =>
  '@count syntax.relation marker="in" from=$' + from + ' to=$quantity' + (ambiguous ? ' attachment=ambiguous' : '');
const bind = (n, source = 'quantity') => '@bound plan.output_bound goal=$goal source=$' + source
  + ' unit=sentence min=' + n + ' max=' + n;
const actor = (domain, name, role) => '@actor plan.actor_binding goal=$goal domain=' + domain + ' actor='
  + quote(name) + (role ? ' role=' + quote(role) : '');
const goal = (kind, topic, named = false) =>
  '@goal plan.artifact_goal source=$request object=$artifact artifact=' + kind
  + (topic ? ' topic=' + quote(topic) + ' topic_source=$topic' : '') + (named ? ' name_source=$name' : '');

const rabbitActor = actor('burrower', 'The rabbits');
const namedFrames = join(
  nominal('topic', 'hero', ['a']),
  '@name.clause syntax.clause form=nonfinite verb="named" complement=$name',
  nominal('name', 'Mira'),
  '@name.link syntax.relation from=$topic to=$name.clause',
);
const namedMira = actor('named_character', 'Mira', 'a hero');

function rabbits({ dependents = ['a'], quantity, owner, ambiguous = false, receiver = false } = {}) {
  return join(
    request(receiver ? 'Tell' : 'Write', receiver),
    receiver ? nominal('listener', 'me') : [],
    nominal('artifact', 'story', dependents), about, nominal('topic', 'rabbits'),
    quantity ? [count(owner, ambiguous), nominal('quantity', 'sentences', quantity)] : [],
  );
}

example('ambiguous-clause-with-sole-object', 'Write a story about rabbits in five sentences.',
  rabbits({ quantity: ['five'], ambiguous: true }), join(goal('story', 'rabbits'), bind(5), rabbitActor));
example('explicit-number-before-topic', 'Write a story in 5 sentences about rabbits.',
  rabbits({ quantity: ['5'] }), join(goal('story', 'rabbits'), bind(5), rabbitActor));
example('explicit-exact-word', 'Write a story about rabbits in exactly five sentences.',
  rabbits({ quantity: ['exactly', 'five'], ambiguous: true }), join(goal('story', 'rabbits'), bind(5), rabbitActor));
example('compound-with-recipient', 'Tell me a five-sentence story about rabbits.',
  rabbits({ dependents: ['a', 'five', 'sentence'], receiver: true }), join(goal('story', 'rabbits'), bind(5, 'artifact'), rabbitActor));
example('maximal-two-digit-nonfiction-bound', 'Create an outline about shorebirds in 99 sentences.',
  join(request('Create'), nominal('artifact', 'outline', ['an']), about, nominal('topic', 'shorebirds'),
    count('request', true), nominal('quantity', 'sentences', ['99'])),
  join(goal('outline', 'shorebirds'), bind(99)));
example('named-role-with-owned-clause-bound', 'Write a story in four sentences about a hero named Mira.',
  join(request(), nominal('artifact', 'story', ['a']), count(), nominal('quantity', 'sentences', ['four']), about, namedFrames),
  join(goal('story', 'a hero', true), bind(4), namedMira));
example('named-role-with-compound-bound', 'Write a 4-sentence story about a hero named Mira.',
  join(request(), nominal('artifact', 'story', ['a', '4', 'sentence']), about, namedFrames),
  join(goal('story', 'a hero', true), bind(4, 'artifact'), namedMira));
example('singular-digit-keeps-the-output-count', 'Create an outline about shorebirds in 1 sentence.',
  join(request('Create'), nominal('artifact', 'outline', ['an']), about, nominal('topic', 'shorebirds'),
    count('request', true), nominal('quantity', 'sentence', ['1'])),
  join(goal('outline', 'shorebirds'), bind(1)));
example('one-sentence-without-topic', 'Write a story in one sentence.',
  join(request(), nominal('artifact', 'story', ['a']), count('request', true), nominal('quantity', 'sentence', ['one'])),
  join(goal('story'), bind(1), actor('traveller', 'The traveler')));

example('topic-owned-count-is-unresolved', 'Write a story about a hero named Mira in four sentences.',
  join(request(), nominal('artifact', 'story', ['a']), about, namedFrames,
    count('topic'), nominal('quantity', 'sentences', ['four'])));
example('ambiguous-dative-attachment', 'Tell me a story about rabbits in five sentences.',
  rabbits({ quantity: ['five'], ambiguous: true, receiver: true }));
example('two-count-obligations', 'Write a five-sentence story about rabbits in six sentences.',
  rabbits({ dependents: ['a', 'five', 'sentence'], quantity: ['six'] }));
example('mixed-obligations', 'Write a story about rabbits in five sentences in French.',
  join(rabbits({ quantity: ['five'], ambiguous: true }),
    '@language.link syntax.relation marker="in" from=$quantity to=$language', nominal('language', 'French')));
example('maximum-is-not-exact', 'Write a story about rabbits in at most five sentences.',
  rabbits({ quantity: ['at', 'most', 'five'] }));
example('dropped-upper-bound-does-not-license-count', 'Write a story about rabbits in up to five sentences.',
  rabbits({ quantity: ['five'] }));
example('dropped-lower-bound-does-not-license-count', 'Write a story about rabbits in at least five sentences.',
  rabbits({ quantity: ['five'] }));
example('dropped-decimal-does-not-license-count', 'Write a story about rabbits in 2.5 sentences.',
  rabbits({ quantity: ['5'] }));
example('dropped-compound-decimal-does-not-license-count', 'Write a 2.5-sentence story about rabbits.',
  rabbits({ dependents: ['a', '5', 'sentence'] }));
example('dropped-compound-maximum-does-not-license-count', 'Write an up to five-sentence story about rabbits.',
  rabbits({ dependents: ['an', 'five', 'sentence'] }));
example('compound-source-must-name-the-artifact', 'Write a five sentence story about a five-sentence poem.',
  rabbits({ dependents: ['a', 'five', 'sentence'] }));
example('invalid-plural-for-one', 'Write a story about rabbits in 1 sentences.',
  rabbits({ quantity: ['1'] }));
example('above-supported-bound', 'Write a story about rabbits in 100 sentences.',
  rabbits({ quantity: ['100'] }));
example('dropped-sign-does-not-license-count', 'Write a story about rabbits in -5 sentences.',
  rabbits({ quantity: ['5'] }));
example('dropped-compound-sign-does-not-license-count', 'Write a - 5-sentence story about rabbits.',
  rabbits({ dependents: ['a', '5', 'sentence'] }));
example('without-compound-source-punctuation', 'Write a five sentence story about rabbits.',
  rabbits({ dependents: ['a', 'five', 'sentence'] }));

export { outputBoundCases };
