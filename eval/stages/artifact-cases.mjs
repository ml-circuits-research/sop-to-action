const quote = JSON.stringify;
const lines = (...items) => items.flat().join('\n');
const artifactCases = [];

function example(family, name, input, expected = '', absent) {
  artifactCases.push({
    id: ['syntax_to_plan', family, name].join('/'),
    stage: 'syntax_to_plan', family, input, expected, ...(absent && { absent }),
  });
}

function prompt(text, { verb = 'Write', noun = 'story', modifiers = [], topic, clauseFields, relationFields, attach = 'object' } = {}) {
  return lines(
    '@turn turn.input text=' + quote(text),
    '@request syntax.clause form=imperative verb=' + quote(verb) + ' complement=$object' + (clauseFields ?? ''),
    '@object syntax.nominal head=' + quote(noun) + modifiers.map((word) => ' dependent=' + quote(word)).join(''),
    topic ? [
      '@link syntax.relation from=$' + attach + ' to=$topic marker="about"' + (relationFields ?? ''),
      '@topic syntax.nominal head=' + quote(topic.at(-1)) + topic.slice(0, -1).map((word) => ' dependent=' + quote(word)).join(''),
    ] : [],
  );
}

function goal(kind, { count, topic } = {}) {
  return '@goal plan.artifact_goal source=$request object=$object artifact=' + kind
    + (count === undefined ? '' : ' count=' + count)
    + (topic === undefined ? '' : ' topic=' + quote(topic) + ' topic_source=$topic');
}

example('artifact-shared-grammar', 'science-list-with-word-count',
  prompt('Create five lists about native bees.', {
    verb: 'Create', noun: 'lists', modifiers: ['five'], topic: ['native', 'bees'],
  }), goal('list', { count: 5, topic: 'native bees' }));

example('artifact-shared-grammar', 'civic-outline-with-digit-count',
  prompt('Create 12 outlines about municipal budgets.', {
    verb: 'Create', noun: 'outlines', modifiers: ['12'], topic: ['municipal', 'budgets'], attach: 'request',
  }), goal('outline', { count: 12, topic: 'municipal budgets' }));

example('artifact-shared-grammar', 'sole-object-licenses-ambiguous-clause-topic',
  prompt('Create an outline about bird migration.', {
    verb: 'Create', noun: 'outline', modifiers: ['an'], topic: ['bird', 'migration'], attach: 'request',
    relationFields: ' attachment=ambiguous',
  }), goal('outline', { topic: 'bird migration' }));

example('artifact-scope', 'ambiguous-marker-on-object-is-not-clause-evidence',
  prompt('Create an outline about bird migration.', {
    verb: 'Create', noun: 'outline', modifiers: ['an'], topic: ['bird', 'migration'],
    relationFields: ' attachment=ambiguous',
  }));

example('artifact-shared-grammar', 'fiction-topic-with-article',
  prompt('Write a story about a lost telescope.', {
    modifiers: ['a'], topic: ['a', 'lost', 'telescope'],
  }), goal('story', { topic: 'a lost telescope' }), { goal: ['count'] });

example('artifact-shared-grammar', 'language-quiz-retains-artifact-kind',
  prompt('Generate 1 quiz about irregular verbs.', {
    verb: 'Generate', noun: 'quiz', modifiers: ['1'], topic: ['irregular', 'verbs'],
  }), goal('quiz', { count: 1, topic: 'irregular verbs' }));

example('artifact-shared-grammar', 'logistics-checklist-without-topic',
  prompt('Prepare the checklist.', { verb: 'Prepare', noun: 'checklist', modifiers: ['the'] }),
  goal('checklist'), { goal: ['count', 'topic', 'topic_source'] });

example('artifact-scope', 'quoted-imperative',
  prompt('“Write a story.”', { modifiers: ['a'] }));
example('artifact-scope', 'reported-imperative',
  lines(prompt('She requested: Write a story.', { modifiers: ['a'] }),
    '@reported syntax.clause form=declarative verb="requested"',
    '@reported.command syntax.relation from=$reported to=$request'));
example('artifact-scope', 'negative-imperative',
  prompt('Do not write a story.', { modifiers: ['a'], clauseFields: ' auxiliary="do" negation="not"' }));
example('artifact-scope', 'negated-topic',
  prompt('Write a story, not about a telescope.', {
    modifiers: ['a'], topic: ['a', 'telescope'], relationFields: ' negation="not"',
  }));
example('artifact-scope', 'other-directive-in-the-turn',
  lines(prompt('Write a story after you revise the list.', { modifiers: ['a'] }),
    '@another syntax.clause form=nonfinite verb="revise"',
    '@sequence syntax.relation from=$request to=$another marker="after"'));
example('artifact-scope', 'unrecognized-object-role',
  prompt('Draw a story.', { verb: 'Draw', modifiers: ['a'] }));
example('artifact-scope', 'unrelated-nominal',
  lines(prompt('Write a story about the moon.', { modifiers: ['a'], topic: ['the', 'moon'] }),
    '@extra syntax.nominal head="unresolved"'));
example('artifact-scope', 'multiple-topic-attachments',
  lines(prompt('Write a story about the moon about the tide.', { modifiers: ['a'], topic: ['the', 'moon'] }),
    '@unsettled syntax.relation from=$request to=$extra marker="about"',
    '@extra syntax.nominal head="tide"'));

example('artifact-quantity', 'range',
  prompt('Write three to five stories.', { noun: 'stories', modifiers: ['three', 'to', 'five'] }));
example('artifact-quantity', 'count-word-requires-plural-noun',
  prompt('Write three story.', { modifiers: ['three'] }));
example('artifact-quantity', 'count-digit-requires-plural-noun',
  prompt('Write 3 story.', { modifiers: ['3'] }));
example('artifact-quantity', 'one-requires-singular-noun',
  prompt('Write one stories.', { noun: 'stories', modifiers: ['one'] }));
example('artifact-quantity', 'digit-one-requires-singular-noun',
  prompt('Write 1 stories.', { noun: 'stories', modifiers: ['1'] }));
example('artifact-quantity', 'qualifiers-are-not-discarded',
  prompt('Create three funny stories.', { verb: 'Create', noun: 'stories', modifiers: ['three', 'funny'] }));
example('artifact-quantity', 'singular-brief-goal-binds-size',
  prompt('Write a short story.', { modifiers: ['a', 'short'] }),
  lines(goal('story', { count: 1 }) + ' size=brief', '@actor plan.actor_binding goal=$goal domain=traveller actor="The traveler"'));

example('artifact-quantity', 'bare-plural-leaves-count-open',
  prompt('Write exercises.', { noun: 'exercises' }), goal('exercise'), { goal: ['count', 'topic', 'topic_source'] });

export { artifactCases };
