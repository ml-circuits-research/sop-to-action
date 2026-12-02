import { attrFirst, attrValues } from '../core/sop.mjs';

const KIND_TRAITS = new Set(['nice', 'kind', 'helpful', 'gentle']);
const CHILD_AUDIENCES = new Set(['child', 'children', 'kid', 'kids', 'toddler', 'toddlers']);
const FICTION_MODIFIERS = new Set(['fictional', 'imaginary', 'pretend', 'made-up', 'fantasy']);
const FACT_MODIFIERS = new Set(['true', 'factual', 'nonfiction', 'non-fiction']);
const INDEFINITE_HEADS = new Set(['something', 'anything', 'one']);
const FRESH_MODIFIERS = new Set(['new', 'fresh', 'different', 'else', 'unrelated']);
const GENERIC_CAST = new Set(['character', 'characters', 'protagonist', 'protagonists', 'subject', 'topic']);
const hasFreshModifier = (words) => words.some((word) => FRESH_MODIFIERS.has(word.toLowerCase()));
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

/**
 * Read narrative roles from the artifact noun and its dependents. The catalog is
 * deliberately absent here: a modifier or an audience can also name an entity.
 */
export function readNarrativeRequest(circuit, { history = [] } = {}) {
  const cues = circuit.byType('lex.cue');
  if (!cues.some((w) => ['request_compose', 'request_invent'].includes(attrFirst(w, 'value')))) return {};
  const relations = circuit.byType('syntax.relation');

  for (const clause of circuit.byType('syntax.clause')) {
    const form = attrFirst(clause, 'form');
    if (form !== 'imperative' && form !== 'interrogative') continue;
    const clauseCues = cues.filter((w) => attrFirst(w, 'clause') === clause.id);
    const localCue = (value) => clauseCues.some((w) => attrFirst(w, 'value') === value);
    const storyHeads = clauseCues.filter((w) => attrFirst(w, 'value') === 'genre_story')
      .map((w) => attrFirst(w, 'token', '').toLowerCase());
    const objects = complements(circuit, clause);
    const story = objects.find((wire) => storyHeads.includes(head(wire).toLowerCase()));
    const openObject = INDEFINITE_HEADS.has(head(objects.at(-1)).toLowerCase());
    const makesUp = attrFirst(clause, 'verb', '').toLowerCase() === 'make'
      && attrValues(clause, 'modifier').some((word) => word.toLowerCase() === 'up');
    const invents = localCue('request_invent') || (localCue('request_compose') && makesUp);
    if (!invents && !localCue('request_compose')) continue;
    if (makesUp && !openObject && !story) continue;

    const artifact = story || (invents ? objects.at(-1) : null);
    if (!artifact && !invents) continue;

    const attached = relations.filter((r) => [clause.id, artifact?.id].includes(attrFirst(r, 'from')));
    const role = (marker) => circuit.get(attrFirst(attached.find((r) => attrFirst(r, 'marker') === marker), 'to'));
    const audience = role('for');
    const cast = role('about') || role('with') || role('of')
      || (invents && !openObject && !story ? artifact : null);
    const naming = relations
      .filter((r) => attrFirst(r, 'from') === cast?.id)
      .map((r) => circuit.get(attrFirst(r, 'to')))
      .find((w) => ['named', 'called'].includes(attrFirst(w, 'verb', '').toLowerCase()));
    const name = nominalSurface(circuit, complements(circuit, naming)[0]);
    const newCast = !name && GENERIC_CAST.has(head(cast).toLowerCase()) && hasFreshModifier(dependents(cast));
    const description = newCast ? '' : nominalSurface(circuit, cast).replace(/^my /i, 'your ');
    const modifiers = dependents(artifact).map((word) => word.toLowerCase());
    const children = CHILD_AUDIENCES.has(head(audience).toLowerCase()) || modifiers.includes('bedtime');
    const fiction = invents || Boolean(name) || children || modifiers.some((word) => FICTION_MODIFIERS.has(word));
    const recipient = objects.some((w) => ['me', 'us'].includes(head(w).toLowerCase()));
    const asksAbility = form === 'interrogative' && !cast && !audience && !recipient
      && attrValues(clause, 'auxiliary').some((word) => word.toLowerCase() === 'can');
    const firstDependent = dependents(cast)[0]?.toLowerCase();
    const topic = name || (!newCast && DETERMINERS.has(firstDependent)
      ? [...dependents(cast).slice(1), head(cast)].join(' ')
      : description);

    // An open invention can change the plot while retaining the immediately
    // preceding story's subject. A named cast or a request for a fresh premise wins.
    const previous = invents && !asksAbility && !cast && !hasFreshModifier(modifiers)
      && !hasFreshModifier(attrValues(clause, 'modifier')) ? history.at(-1)?.narrative : null;
    return {
      narrative_style: asksAbility ? 'ability' : 'request',
      narrative_mode: modifiers.some((word) => FACT_MODIFIERS.has(word)) ? 'grounded' : fiction ? 'fiction' : 'auto',
      narrative_topic: topic || previous?.topic || '',
      narrative_cast: description || previous?.cast || '',
      narrative_name: name || previous?.name || '',
      narrative_trait: previous?.trait || (dependents(cast).some((word) => KIND_TRAITS.has(word.toLowerCase())) ? 'kind' : ''),
      narrative_audience: children ? 'children' : nominalSurface(circuit, audience) || previous?.audience || '',
    };
  }
  return {};
}
