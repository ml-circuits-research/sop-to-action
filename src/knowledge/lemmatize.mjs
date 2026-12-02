const IRREGULAR_NOUNS = new Map([
  ['penguins', 'penguin'],
  ['dolphins', 'dolphin'],
  ['ostriches', 'ostrich'],
  ['octopuses', 'octopus'],
  ['octopi', 'octopus'],
  ['fireflies', 'firefly'],
  ['butterflies', 'butterfly'],
  ['wolves', 'wolf'],
  ['foxes', 'fox'],
  ['mice', 'mouse'],
  ['geese', 'goose'],
  ['teeth', 'tooth'],
  ['feet', 'foot'],
  ['children', 'child'],
  ['people', 'person'],
  ['countries', 'country'],
  ['cities', 'city'],
  ['neighbours', 'neighbour'],
  ['neighbors', 'neighbour'],
  ['wings', 'wing'],
  ['rings', 'ring'],
  ['chords', 'chord'],
  ['planets', 'planet'],
  ['stars', 'star'],
  ['moons', 'moon'],
  ['comets', 'comet'],
  ['animals', 'animal'],
  ['birds', 'bird'],
  ['mammals', 'mammal'],
  ['fishes', 'fish'],
  ['fish', 'fish'],
  ['sheep', 'sheep'],
  ['deer', 'deer'],
  ['ideas', 'idea'],
  ['trees', 'tree'],
  ['leaves', 'leaf'],
  ['lives', 'life'],
  ['skies', 'sky'],
  ['stories', 'story'],
]);

const IRREGULAR_VERBS = new Map([
  ['are', 'be'],
  ['is', 'be'],
  ['am', 'be'],
  ["'m", 'be'],
  ['’m', 'be'],
  ['said', 'say'],
  ['told', 'tell'],
  ['was', 'be'],
  ['were', 'be'],
  ['been', 'be'],
  ['being', 'be'],
  ['has', 'have'],
  ['had', 'have'],
  ['having', 'have'],
  ['does', 'do'],
  ['did', 'do'],
  ['doing', 'do'],
  ['goes', 'go'],
  ['went', 'go'],
  ['drinking', 'drink'],
  ['drank', 'drink'],
  ['playing', 'play'],
  ['played', 'play'],
  ['flying', 'fly'],
  ['flew', 'fly'],
  ['flies', 'fly'],
  ['swimming', 'swim'],
  ['swam', 'swim'],
  ['living', 'live'],
  ['lived', 'live'],
  ['lives', 'live'],
  ['eating', 'eat'],
  ['ate', 'eat'],
  ['eats', 'eat'],
  ['glowing', 'glow'],
  ['glows', 'glow'],
  ['loving', 'love'],
  ['loved', 'love'],
  ['loves', 'love'],
  ['liking', 'like'],
  ['liked', 'like'],
  ['likes', 'like'],
  ['enjoying', 'enjoy'],
  ['enjoyed', 'enjoy'],
  ['enjoys', 'enjoy'],
  ['talking', 'talk'],
  ['talked', 'talk'],
  ['spoken', 'speak'],
  ['comparing', 'compare'],
  ['compared', 'compare'],
  ['summarizing', 'summarize'],
  ['summarising', 'summarize'],
  ['summarise', 'summarize'],
  ['composing', 'compose'],
  ['connecting', 'connect'],
  ['connected', 'connect'],
  ['exploring', 'explore'],
  ['unwinding', 'unwind'],
]);

export const STOP_WORDS = new Set([
  'a', 'an', 'the', 'this', 'that', 'these', 'those', 'my', 'your', 'our', 'their', 'his', 'her',
  'some', 'any', 'few', 'many', 'much', 'more', 'most', 'way', 'too', 'very', 'really', 'just',
  'only', 'all', 'every', 'each', 'both', 'other', 'another', 'such', 'so', 'even', 'still',
  'there', 'here', 'far', 'right', 'now', 'today', 'honestly', 'actually', 'basically', 'well',
  'please', 'wait', 'hey', 'hi', 'hello', 'thanks', 'yes', 'no', 'maybe', 'probably', 'guess',
  'thing', 'things', 'something', 'anything', 'somewhere', 'anywhere', 'everywhere', 'nowhere',
  'someone', 'anyone', 'everyone', 'nobody', 'break', 'bit', 'lot',
]);

/** Nouns that act as relational/meta words rather than standalone entities to look up. */
export const NON_ENTITY_NOUNS = new Set([
  'name', 'common', 'neighbour', 'neighbor', 'country', 'city', 'point', 'part', 'parts',
  'fact', 'facts', 'idea', 'ideas', 'reflection', 'summary', 'day', 'year', 'time', 'chord',
  'wing', 'wings', 'ring', 'rings', 'moon', 'moons', 'colour', 'color', 'size', 'area',
]);

export const PRONOUNS = new Set([
  'i', 'me', 'my', 'mine', 'we', 'us', 'our', 'you', 'your', 'it', 'its', 'they', 'them', 'their',
  'he', 'him', 'she', 'her', 'one', 'ones',
]);

export const WH_WORDS = new Set([
  'what', 'which', 'who', 'whom', 'whose', 'where', 'when', 'why', 'how',
]);

export function lemmatizeNoun(word) {
  const w = String(word ?? '').trim().toLowerCase();
  if (!w) return '';
  if (IRREGULAR_NOUNS.has(w)) return IRREGULAR_NOUNS.get(w);
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
  if (/(ches|shes|xes|zes|sses)$/.test(w) && w.length > 4) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is') && w.length > 3) {
    return w.slice(0, -1);
  }
  return w;
}

export function lemmatizeVerb(word) {
  const w = String(word ?? '').trim().toLowerCase();
  if (!w) return '';
  if (IRREGULAR_VERBS.has(w)) return IRREGULAR_VERBS.get(w);
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
  if (w.endsWith('ing') && w.length > 5) {
    const base = w.slice(0, -3);
    if (base.length >= 3 && base.at(-1) === base.at(-2)) return base.slice(0, -1);
    return base;
  }
  if (w.endsWith('ed') && w.length > 4) {
    const base = w.slice(0, -2);
    if (base.length >= 3 && base.at(-1) === base.at(-2)) return base.slice(0, -1);
    return base;
  }
  if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) return w.slice(0, -1);
  return w;
}
