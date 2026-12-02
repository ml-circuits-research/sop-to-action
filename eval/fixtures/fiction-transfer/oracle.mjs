// Conservative observations on delivered English prose. These tests do not
// assign a style or creativity score.
const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });
const word = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu;
const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
const compact = (value) => value.trim().replace(/\s+/gu, ' ');
const eventGroups = [
  ['discover', '(?:discover(?:s|ed)?|finds?|found|notic(?:e|es|ed)|saw|see(?:s)?)'],
  ['move', '(?:mov(?:e|es|ed)|walk(?:s|ed)?|ran|runs?|went|goes|travel(?:s|ed)?|follow(?:s|ed)?|returned?)'],
  ['recover', '(?:recover(?:s|ed)?|retriev(?:e|es|ed)|rescu(?:e|es|ed)|help(?:s|ed)?|sav(?:e|es|ed))'],
  ['work', '(?:work(?:s|ed)?|fix(?:es|ed)?|mend(?:s|ed)?|repair(?:s|ed)?|built|builds?|mak(?:e|es)|made|set|sets)'],
  ['transfer', '(?:carry|carries|carried|lift(?:s|ed)?|brought|brings?|gave|gives?|took|takes?|hand(?:s|ed)?|left|leaves?|dropped)'],
  ['open', '(?:open(?:s|ed)?|unlock(?:s|ed)?|clos(?:e|es|ed)|free(?:s|d)?)'],
  ['plan', '(?:want(?:s|ed)?|decid(?:e|es|ed)|wait(?:s|ed)?|hop(?:e|es|ed)|look(?:s|ed)?|search(?:es|ed)?|ask(?:s|ed)?)'],
  ['share', '(?:shar(?:e|es|ed)|show(?:s|ed)?|told|tells?|point(?:s|ed)?|celebrat(?:e|es|ed))'],
];
const connector = /\b(?:because|so that|so|therefore|as a result)\b/iu;
const pronouns = ['he', 'she', 'it', 'they'];
const actions = eventGroups.map(([name, verbs]) => [name, new RegExp(`\\b${verbs}\\b`, 'iu')]);
const actorPattern = (actor) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${escape(actor)}(?:\\s+(?:then|finally|quickly|slowly))?\\s+(?:${eventGroups.map(([, verbs]) => verbs).join('|')})\\b`, 'iu');

function mentions(text, phrase, fold) {
  return new RegExp(`(?<![\\p{L}\\p{N}])${escape(phrase)}(?![\\p{L}\\p{N}])`, fold ? 'iu' : 'u').test(text);
}

function eventRoles(text) {
  return new Set(actions.filter(([, pattern]) => pattern.test(text)).map(([name]) => name));
}

function links(first, second, actors) {
  const left = eventRoles(first), right = eventRoles(second);
  return left.size > 0 && right.size > 0 && [...left].some((one) => [...right].some((two) => one !== two))
    && actors.some((actor) => actorPattern(actor).test(first))
    && [...actors, ...pronouns].some((actor) => actorPattern(actor).test(second));
}

export function observeFiction(testCase, reply, deliveredStory) {
  if (!deliveredStory || typeof reply !== 'string' || reply.length > 5000) return null;
  const text = compact(reply);
  const pieces = [...sentences.segment(text)].map(({ segment }) => compact(segment)).filter(Boolean);
  const words = text.match(word)?.length ?? 0;
  const topicMention = !testCase.topic.length || testCase.topic.some((topic) => mentions(text, topic, true));
  const namesPresent = testCase.names.every((name) => mentions(text, name, false));
  const actors = [...testCase.names, ...testCase.topic];
  const topicActs = testCase.topic.some((topic) => actorPattern(topic).test(text));
  const namesAct = testCase.names.every((name) => actorPattern(name).test(text));
  const namedAliasActs = testCase.names.length === 1 && topicActs
    && new RegExp(`\\b(?:named|called) ${escape(testCase.names[0])}\\b`, 'u').test(text);
  let dependency = false;
  for (let i = 0; i < pieces.length; i++) {
    const sentence = pieces[i];
    const join = connector.exec(sentence);
    if (!join) continue;
    const before = sentence.slice(0, join.index);
    const after = sentence.slice(join.index + join[0].length);
    if (links(before.trim() || pieces[i - 1] || '', after, actors)) dependency = true;
  }
  const roleCount = eventRoles(text).size;
  return {
    words, sentences: pieces.length,
    briefForm: pieces.length >= 2 && pieces.length <= 8 && words >= 12 && words <= 160
      && new Set(pieces).size === pieces.length && /[.!?][”"']?$/u.test(text),
    topicMention, namesPresent,
    activeProtagonist: (testCase.names.length ? namesAct || namedAliasActs : topicActs) ? true : null,
    distinctEventRoles: roleCount >= 2 ? true : null,
    explicitCausalLink: dependency ? true : null,
  };
}
