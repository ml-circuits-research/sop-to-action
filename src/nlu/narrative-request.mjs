import { attrFirst, attrValues } from '../core/sop.mjs';

const KIND_TRAITS = new Set(['nice', 'kind', 'helpful', 'gentle']);
const CHILD_AUDIENCES = new Set(['child', 'children', 'kid', 'kids', 'toddler', 'toddlers']);
const FICTION_MODIFIERS = new Set(['fictional', 'imaginary', 'pretend', 'made-up', 'fantasy']);
const FACT_MODIFIERS = new Set(['true', 'factual', 'nonfiction', 'non-fiction']);
const INDEFINITE_HEADS = new Set(['something', 'anything', 'one']);
const FRESH_MODIFIERS = new Set(['new', 'fresh', 'different', 'else', 'unrelated']);
const GENERIC_CAST = new Set(['character', 'characters', 'protagonist', 'protagonists', 'subject', 'topic']);
const hasFreshModifier = (words) => words.some((word) => FRESH_MODIFIERS.has(word.toLowerCase()));
const SMALL_NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const LENGTH_RELATIONS = new Map([['narrative_expand', 2], ['narrative_contract', 0.65]]);
const REVISION_REFERENTS = new Set(['it', 'this', 'that']);
const NARRATIVE_OUTCOMES = new Set(['narrative_result', 'compose_story', 'compose_thin']);
const DETERMINERS = new Set(['a', 'an', 'the', 'some', 'my', 'your', 'our', 'their']);

const head = (wire) => attrFirst(wire, 'head', '');
const dependents = (wire) => attrValues(wire, 'dependent');
const complements = (circuit, wire) => attrValues(wire, 'complement').map((id) => circuit.get(id));

function nominalSurface(circuit, wire) {
  if (wire?.type === 'syntax.coordination') {
    const conjuncts = attrValues(wire, 'conjunct').map((id) => nominalSurface(circuit, circuit.get(id)));
    return conjuncts.join(` ${attrFirst(wire, 'conjunction', 'and')} `);
  }
  return [...dependents(wire), head(wire)].filter(Boolean).join(' ');
}


function readCount(tokens, end) {
  const last = tokens[end - 1];
  if (/^\d+$/.test(last)) return Number(last);
  if (last === 'a') return 1;
  let i = end - 1;
  let count = 0;
  const small = SMALL_NUMBERS.indexOf(tokens[i]);
  if (small >= 0) {
    count = small;
    i--;
  }
  const tens = TENS.findIndex((word) => word && word === tokens[i]);
  if (tens >= 2 && count < 10) {
    count += tens * 10;
    i--;
  }
  if (tokens[i] === 'and') i--;
  if (tokens[i] === 'hundred') {
    const hundreds = SMALL_NUMBERS.indexOf(tokens[i - 1]);
    if (hundreds > 0 && hundreds < 10) count += hundreds * 100;
  }
  return count;
}

function readLength(parts) {
  for (const part of parts) {
    const tokens = part.toLowerCase().match(/[a-z]+|[0-9]+/g) || [];
    for (let i = 1; i < tokens.length; i++) {
      const unit = tokens[i].replace(/s$/, '');
      if (unit !== 'page' && unit !== 'word') continue;
      const count = readCount(tokens, i);
      if (Number.isSafeInteger(count) && count > 0) return { [unit + 's']: count };
    }
  }
  return {};
}

function castDescription(circuit, cast) {
  return nominalSurface(circuit, cast)
    .replace(/^my /i, 'your ')
    .replace(/^an (?!(?:heir|honest|honor|hour)\b)(?=[^aeiou])/i, 'a ');
}

function revisionFeatures(previous, { words, pages, direction }) {
  return {
    narrative_style: 'revision',
    narrative_mode: previous.mode,
    narrative_topic: previous.topic,
    narrative_cast: previous.cast,
    narrative_name: previous.name,
    narrative_trait: previous.trait,
    narrative_heroic: previous.heroic,
    narrative_audience: previous.audience,
    narrative_arc: previous.arc,
    narrative_opening: previous.opening,
    narrative_protagonist: previous.protagonist,
    narrative_words: words || (!pages && direction ? Math.max(12, Math.round(previous.wordCount * direction)) : ''),
    narrative_pages: pages || '',
  };
}

/**
 * Read narrative roles from the artifact noun and its dependents. The catalog is
 * deliberately absent here: a modifier or an audience can also name an entity.
 */
export function readNarrativeRequest(circuit, { history = [] } = {}) {
  const cues = circuit.byType('lex.cue');
  const latestNarrative = history.at(-1)?.narrative;
  const relations = circuit.byType('syntax.relation');

  for (const clause of circuit.byType('syntax.clause')) {
    const form = attrFirst(clause, 'form');
    const verb = attrFirst(clause, 'verb', '').toLowerCase();
    const firstPerson = head(circuit.get(attrFirst(clause, 'subject'))).toLowerCase() === 'i';
    const expressedDesire = form === 'declarative' && firstPerson && ['want', 'need'].includes(verb);
    if (form !== 'imperative' && form !== 'interrogative' && !expressedDesire) continue;
    const clauseCues = cues.filter((w) => attrFirst(w, 'clause') === clause.id);
    const localCue = (value) => clauseCues.some((w) => attrFirst(w, 'value') === value);
    const storyHeads = clauseCues.filter((w) => attrFirst(w, 'value') === 'genre_story')
      .map((w) => attrFirst(w, 'token', '').toLowerCase());
    const objects = complements(circuit, clause);
    const story = objects.find((wire) => storyHeads.includes(head(wire).toLowerCase()));
    const attached = relations.filter((r) => [clause.id, story?.id].includes(attrFirst(r, 'from')));
    const role = (marker) => circuit.get(attrFirst(attached.find((r) => attrFirst(r, 'marker') === marker), 'to'));
    const modifiers = attrValues(clause, 'modifier').flatMap((word) => word.toLowerCase().split(/\s+/));
    const editRelation = clauseCues.find((cue) => attrFirst(cue, 'kind') === 'relation'
      && attrFirst(cue, 'token', '') === verb
      && (LENGTH_RELATIONS.has(attrFirst(cue, 'value')) || attrFirst(cue, 'value') === 'narrative_revise'));
    const modifierRelation = clauseCues.find((cue) => attrFirst(cue, 'kind') === 'relation'
      && modifiers.includes(attrFirst(cue, 'token', ''))
      && LENGTH_RELATIONS.has(attrFirst(cue, 'value')));
    const direction = LENGTH_RELATIONS.get(attrFirst(editRelation, 'value'))
      || LENGTH_RELATIONS.get(attrFirst(modifierRelation, 'value')) || 0;
    const referent = objects.some((w) => REVISION_REFERENTS.has(head(w).toLowerCase()));
    const comparative = attached.some((r) => attrFirst(r, 'marker') === 'than');
    const length = readLength([
      ...objects.map((w) => nominalSurface(circuit, w)),
      ...['to', 'in', 'at', 'of'].map((marker) => nominalSurface(circuit, role(marker))),
      modifiers.join(' '),
    ]);
    if (!length.pages && story && NARRATIVE_OUTCOMES.has(latestNarrative?.outcome)
      && head(role('on')).toLowerCase() === 'page' && !dependents(role('on')).length) length.pages = 1;
    const explicitCast = role('about') || role('with') || role('of');
    if (NARRATIVE_OUTCOMES.has(latestNarrative?.outcome) && !explicitCast && !comparative
      && !hasFreshModifier(dependents(story))
      && !dependents(story).some((word) => FACT_MODIFIERS.has(word.toLowerCase()) || FICTION_MODIFIERS.has(word.toLowerCase()))
      && (story || referent)
      && (length.pages || length.words || direction)
      && (expressedDesire || localCue('request_compose') || editRelation)) {
      return revisionFeatures(latestNarrative, { ...length, direction });
    }

    const openObject = INDEFINITE_HEADS.has(head(objects.at(-1)).toLowerCase());
    const makesUp = attrFirst(clause, 'verb', '').toLowerCase() === 'make'
      && attrValues(clause, 'modifier').some((word) => word.toLowerCase() === 'up');
    const invents = localCue('request_invent') || (localCue('request_compose') && makesUp);
    if (!invents && !localCue('request_compose') && !(expressedDesire && story)) continue;
    if (makesUp && !openObject && !story) continue;

    const artifact = story || (invents ? objects.at(-1) : null);
    if (!artifact && !invents) continue;

    const inventionRole = (marker) => circuit.get(attrFirst(relations.find((r) =>
      attrFirst(r, 'from') === artifact?.id && attrFirst(r, 'marker') === marker), 'to'));
    const audience = role('for') || inventionRole('for');
    const cast = explicitCast || inventionRole('about') || inventionRole('with') || inventionRole('of')
      || (invents && !openObject && !story ? artifact : null);
    const naming = relations
      .filter((r) => attrFirst(r, 'from') === cast?.id)
      .map((r) => circuit.get(attrFirst(r, 'to')))
      .find((w) => ['named', 'called'].includes(attrFirst(w, 'verb', '').toLowerCase()));
    const apposition = relations
      .filter((r) => !attrFirst(r, 'marker') && attrFirst(r, 'from') === cast?.id)
      .map((r) => circuit.get(attrFirst(r, 'to')))
      .find((w) => w?.type === 'syntax.nominal' && DETERMINERS.has(dependents(w)[0]?.toLowerCase()));
    const name = nominalSurface(circuit, complements(circuit, naming)[0])
      || (apposition ? nominalSurface(circuit, cast) : '');
    const newCast = !name && GENERIC_CAST.has(head(cast).toLowerCase()) && hasFreshModifier(dependents(cast));
    const description = newCast ? '' : castDescription(circuit, apposition || cast);
    const artifactModifiers = dependents(artifact).map((word) => word.toLowerCase());
    const children = CHILD_AUDIENCES.has(head(audience).toLowerCase()) || artifactModifiers.includes('bedtime');
    const fiction = invents || Boolean(name) || children || artifactModifiers.some((word) => FICTION_MODIFIERS.has(word));
    const recipient = objects.some((w) => ['me', 'us'].includes(head(w).toLowerCase()));
    const asksAbility = form === 'interrogative' && !cast && !audience && !recipient && !length.pages && !length.words
      && attrValues(clause, 'auxiliary').some((word) => word.toLowerCase() === 'can');
    const firstDependent = dependents(cast)[0]?.toLowerCase();
    const topic = name || (!newCast && DETERMINERS.has(firstDependent)
      ? [...dependents(cast).slice(1), head(cast)].join(' ')
      : description);

    // An open invention can change the plot while retaining the immediately
    // preceding story's subject. A named cast or a request for a fresh premise wins.
    const previous = invents && !asksAbility && !cast && !hasFreshModifier(artifactModifiers)
      && !hasFreshModifier(attrValues(clause, 'modifier')) ? history.at(-1)?.narrative : null;
    return {
      narrative_style: asksAbility ? 'ability' : 'request',
      narrative_mode: artifactModifiers.some((word) => FACT_MODIFIERS.has(word)) ? 'grounded' : fiction ? 'fiction' : 'auto',
      narrative_words: length.words || '',
      narrative_pages: length.pages || '',
      narrative_topic: topic || previous?.topic || '',
      narrative_cast: description || previous?.cast || '',
      narrative_name: name || previous?.name || '',
      narrative_heroic: previous?.heroic || (cues.some((cue) => attrFirst(cue, 'value') === 'heroic_role'
        && attrFirst(cue, 'token') === head(apposition || cast).toLowerCase()) ? 'true' : ''),
      narrative_trait: previous?.trait || (dependents(cast).some((word) => KIND_TRAITS.has(word.toLowerCase())) ? 'kind' : ''),
      narrative_audience: children ? 'children' : nominalSurface(circuit, audience) || previous?.audience || '',
    };
  }
  return {};
}
