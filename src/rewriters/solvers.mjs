import { attrFirst, attrValues } from '../core/sop.mjs';
import { rememberUserName } from '../core/session-identity.mjs';
import { lemmatizeNoun } from '../knowledge/lemmatize.mjs';
import { lifespanYears, plainYearNumbers } from '../knowledge/year-spans.mjs';
import { collectCircuitTokens } from './assimilate.mjs';

/**
 * The dates an entity's own prose states, as `{ born, died }` with `{ chron, label }` years, plus
 * the catalog entry the statement came from. A lifespan lives in the entity's gloss or summary
 * ("Nero ... (37-68)"), so those prose keys are read first; a single stated year fills `died`.
 */
const LIFESPAN_TEXT_KEYS = ['gloss', 'summary', 'about', 'lead_fact', 'detail_fact', 'causal_fact'];

function lifespanFor(ent, catalog) {
  let single = null;
  for (const key of LIFESPAN_TEXT_KEYS) {
    const entries = ent.attrs?.get(key);
    if (!entries?.length) continue;
    for (const e of entries) {
      const life = lifespanYears(e.val);
      if (!life) continue;
      const found = { ...life, shard: e.shard, wireId: e.wireId, attr: key };
      if (life.born && life.died) return found;
      if (!single && life.died) single = found;
    }
  }
  return single;
}

/**
 * The yes/no verdict for an ordering question: the year the turn asks about is compared against
 * the year the question names, using the `relation` cue the user stated ("died before the year
 * 100"). When the turn states no relation there is no verdict, and the plain fact stands.
 */
function orderingVerdict({ circuit, ctx, compared }) {
  if (!Number.isFinite(compared)) return null;
  const relations = circuit.byType('lex.cue')
    .filter((w) => attrFirst(w, 'kind') === 'relation')
    .map((w) => attrFirst(w, 'value', ''));
  if (!relations.length) return null;
  const years = plainYearNumbers(ctx.text);
  if (!years.length) return null;
  const bound = years[years.length - 1];
  if (relations.includes('before')) return { verdict: compared < bound ? 'yes' : 'no' };
  if (relations.includes('after')) return { verdict: compared > bound ? 'yes' : 'no' };
  return null;
}

function stripTrailingDot(s) {
  return s.endsWith('.') ? s.slice(0, -1) : s;
}

function addFinding(circuit, added, data, wave, cap) {
  const w = circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
    kind: data.kind,
    entity: data.entity || undefined,
    other: data.other || undefined,
    attr: data.attr || undefined,
    val: data.val !== undefined ? String(data.val) : undefined,
    answer_to: data.answerTo ? `$${data.answerTo}` : undefined,
    verdict: data.verdict || undefined,
    text: data.text,
    source_shard: data.sourceShard || 'session',
    source_wire: data.sourceWire || undefined,
    interest: data.interest !== undefined ? String(Number(data.interest).toFixed(2)) : '1.00',
  }, {
    kind: 'atom',
    entity: 'atom',
    other: 'atom',
    attr: 'atom',
    val: 'string',
    answer_to: 'ref',
    verdict: 'atom',
    text: 'string',
    source_shard: 'string',
    source_wire: 'atom',
    interest: 'atom',
  });
  added.push(w);
  return w;
}

function getKnownTurnEntities(circuit, catalog) {
  const wires = [...circuit.byType('turn.entity')]
    .filter((e) => attrFirst(e, 'known') === 'true')
    .sort((a, b) => (attrFirst(b, 'role') === 'primary_target' ? 1 : 0) - (attrFirst(a, 'role') === 'primary_target' ? 1 : 0));
  return wires.map((e) => catalog.lookup(attrFirst(e, 'name'))).filter(Boolean);
}

function getUnknownTurnEntities(circuit) {
  return circuit
    .byType('turn.entity')
    .filter((e) => attrFirst(e, 'known') !== 'true' && attrFirst(e, 'proper_unknown') === 'true')
    .map((e) => attrFirst(e, 'surface') || attrFirst(e, 'name'));
}

export function formatAttrFactText(ent, attr, vals, catalog, entries = []) {
  const name = ent.displayName;
  const rawList = Array.isArray(vals) ? vals : [vals];
  const vList = [...new Set(rawList)];
  const joined = vList.length <= 1 ? vList[0] : `${vList.slice(0, -1).join(', ')} and ${vList.at(-1)}`;
  const primaryType = entries[0]?.type || '';

  if (attr === 'cannot') return `${name} cannot ${joined}`;
  if (attr === 'can') return `${name} can ${joined}`;
  if (attr === 'eats') return `${name} eats ${joined}`;
  if (attr === 'habitat') return `${name} lives in ${joined}`;
  if (attr === 'covering') return `${name} is covered in ${joined}`;
  if (attr === 'legs') return `${name} has ${joined} legs`;
  if (attr === 'sound') return `${name} makes a ${joined} sound`;
  if (attr === 'baby') return `a baby ${name} is called a ${joined}`;
  if (attr === 'diet') return `${name} is a ${joined}`;
  if (attr === 'comes_from') return `${name} comes from ${joined}`;
  if (attr === 'grows_on') return `${name} grows on a ${joined}`;
  if (attr === 'group') {
    if (primaryType === 'k.actions.action') return `${name} is an everyday action (${joined})`;
    if (primaryType === 'k.people.role') return `${name} is a ${joined} role`;
    if (primaryType === 'k.space.body') return `${name} belongs to the ${joined} planets`;
    return `a group of ${name}s is called a ${joined}`;
  }
  if (attr === 'class') return `${name} is a ${joined}`;
  if (attr === 'colour') return `${name} is ${joined}`;
  if (attr === 'colour_why') {
    const body = joined.charAt(0).toLowerCase() + stripTrailingDot(joined.slice(1));
    return body.toLowerCase().includes(name.toLowerCase()) ? body : `on ${name}, ${body}`;
  }
  if (attr === 'about') {
    const body = stripTrailingDot(joined);
    return body.toLowerCase().includes(name.toLowerCase()) ? body : `${name}: ${body}`;
  }
  if (attr === 'neighbour') return `${name} borders ${joined}`;
  if (attr === 'capital') return `the capital of ${name} is ${joined}`;
  if (attr === 'landlocked') return joined === 'true' ? `${name} is landlocked` : `${name} has a sea coastline`;
  if (attr === 'continent') return `${name} is in ${joined}`;
  if (attr === 'region') return `${name} is in ${joined}`;
  if (attr === 'population') return `${name} has a population of about ${Number(joined).toLocaleString('en-US')}`;
  if (attr === 'area') return `${name} covers about ${Number(joined).toLocaleString('en-US')} km²`;
  if (attr === 'moons' || attr === 'moons_about') return `${name} has ${attr === 'moons_about' ? 'about ' : ''}${joined} ${joined === '1' ? 'moon' : 'moons'}`;
  if (attr === 'rings') return joined === 'true' ? `${name} has rings` : `${name} has no rings`;
  if (attr === 'orbit_years') return `${name} takes ${joined} Earth years to orbit the Sun`;
  if (attr === 'orbit_days_about') return `${name} takes about ${joined} days to orbit the Sun`;
  if (attr === 'day_hours_about') return `a day on ${name} lasts about ${joined} hours`;
  if (attr === 'diameter_about') return `${name} has a diameter of about ${Number(joined).toLocaleString('en-US')} km`;
  if (attr === 'temperature_about') return `${name} has a temperature around ${joined}°C`;
  if (attr === 'has') return `${name} has ${joined}`;
  if (attr === 'used_for') return `${name} is used for ${joined}`;
  if (attr === 'made_of') return `${name} is made of ${joined}`;
  if (attr === 'note') return `the ${name} chord contains the notes ${joined}`;
  if (attr === 'speed_about') return `${name} reaches a top speed of about ${joined} km/h`;
  if (attr === 'size_about') return `${name} is roughly ${joined} m long`;
  if (attr === 'weight_about') return `${name} weighs roughly ${joined} kg`;
  if (attr === 'weight_class') return `${name} has a ${joined} weight`;
  if (attr === 'price_class') return `${name} is in the ${joined} price range`;
  if (attr === 'time') return `${name} is typically associated with ${joined}`;
  if (attr === 'from') return `${name} is a kind of ${joined}`;
  if (attr === 'parallel') return `the parallel key of ${name} is ${joined}`;
  if (attr === 'relative') return `the relative key of ${name} is ${joined}`;
  if (attr === 'enharmonic') return `in music notation, the note ${name} has enharmonic spellings like ${joined}`;
  if (attr === 'quality') return `${name} is a ${joined} chord`;
  if (attr === 'language') return `the official language of ${name} is ${joined}`;
  if (attr === 'formal') return `${name} is officially called the ${joined}`;
  if (attr === 'gloss') {
    const g = stripTrailingDot(joined);
    const gl = g.toLowerCase();
    const startsArticleOrPrep = ['a ', 'an ', 'the ', 'in ', 'on ', 'of '].some((p) => gl.startsWith(p));
    if (startsArticleOrPrep) return `${name} is ${g}`;
    // A gloss states what the word DOES far more often than what it IS ("writes (books, stories,
    // articles) professionally"), so the article is only inserted when the gloss opens with a noun
    // phrase. The word class comes from the lexical world, never from a list in this file.
    if (catalog?.isVerbForm?.(gl.split(' ', 1)[0])) return `${name} is ${g}`;
    const art = 'aeiouAEIOU'.includes(g[0] || '') ? 'an' : 'a';
    return `${name} is ${art} ${g}`;
  }
  if (attr === 'instance_of') {
    const v0 = vList[0];
    const useAn = 'aeiouAEIOU'.includes(v0?.[0] || '') && !v0.toLowerCase().startsWith('eu');
    return `${name} is ${useAn ? 'an' : 'a'} ${v0}`;
  }
  if (attr === 'is_a') return `${name} is ${'aeiouAEIOU'.includes(vList[0]?.[0] || '') ? 'an' : 'a'} ${vList[0]}`;
  if (attr === 'kind') return `${name} is ${'aeiouAEIOU'.includes(vList[0]?.[0] || '') ? 'an' : 'a'} ${vList[0]}`;
  if (attr === 'used_by') return `${name} is commonly used by ${joined}`;
  if (attr === 'lead_fact' || attr === 'detail_fact' || attr === 'causal_fact') {
    return stripTrailingDot(joined);
  }
  if (attr === 'summary') {
    const body = stripTrailingDot(joined);
    const bl = body.toLowerCase();
    if (bl.includes(name.toLowerCase())) return body;
    if (['a ', 'an ', 'the '].some((p) => bl.startsWith(p))) {
      return `${name} is ${body.charAt(0).toLowerCase()}${body.slice(1)}`;
    }
    const useAn = 'aeiouAEIOU'.includes(body[0] || '') && !bl.startsWith('eu');
    return `${name} is ${useAn ? 'an' : 'a'} ${body}`;
  }
  if (attr === 'creator') return `${name} was created or pioneered by ${joined}`;
  if (attr === 'notable_work') return `a landmark work associated with ${name} is ${joined}`;
  if (attr === 'era') return `${name} belongs to ${joined}`;
  if (attr === 'field') return `${name} spans ${joined}`;
  if (attr === 'year') return `${name} is dated around ${joined}`;
  if (attr === 'died') return `${name} died in ${joined}`;
  if (attr === 'born') return `${name} was born in ${joined}`;
  if (attr === 'cause') return `${name} was driven by ${joined}`;
  if (attr === 'effect') return `${name} led to ${joined}`;
  if (attr === 'influenced_by') return `${name} was influenced by ${joined}`;
  if (attr === 'country') {
    return primaryType.startsWith('k.geo.') ? `the country of ${name} is ${joined}` : `${name} is associated with ${joined}`;
  }
  return `the ${attr.replaceAll('_', ' ')} of ${name} is ${joined}`;
}

function findBridgeForEntity(catalog, entityName) {
  return catalog.customBridges.filter((b) => attrFirst(b, 'entity', '').toLowerCase() === entityName.toLowerCase());
}

/** Memory recall into Blackboard & memory consolidation. */
export function opMemoryRecallContext({ circuit, ctx, wave }) {
  const { session } = ctx;
  const added = [];
  if (session.userName) {
    added.push(circuit.makeWire(circuit.nextId('mf'), 'mem.fact', { key: 'user_name', val: session.userName }, { key: 'atom', val: 'atom' }));
  }
  for (const like of session.memory?.likes || []) {
    added.push(circuit.makeWire(circuit.nextId('mf'), 'mem.fact', { key: 'user_like', val: like }, { key: 'atom', val: 'atom' }));
  }
  for (const s of session.said || []) {
    added.push(circuit.makeWire(circuit.nextId('ms'), 'mem.said', { entity: s.entity, key: s.key, val: s.val }, { entity: 'atom', key: 'atom', val: 'string' }));
  }
  if (added.length) circuit.applyPatch({ add: added }, { viaOp: 'memory.recall_context', wave });
  return { summary: `loaded ${added.length} memory wires` };
}

export function opMemoryConsolidate({ circuit, ctx, wave }) {
  const { session } = ctx;
  const claims = circuit.byType('turn.claim');
  const added = [];

  for (const c of claims) {
    const kind = attrFirst(c, 'kind');
    const val = attrFirst(c, 'val');
    if (kind === 'user_name' && val) {
      rememberUserName(session, val);
      addFinding(circuit, added, {
        kind: 'remembered',
        entity: 'user',
        attr: 'name',
        val,
        text: `user name is ${val}`,
        sourceShard: 'session.memory',
      }, wave, 'memory.consolidate');
    } else if (kind === 'user_like' && val) {
      session.memory = session.memory || { likes: [], facts: [] };
      if (!session.memory.likes.includes(val)) session.memory.likes.push(val);
      addFinding(circuit, added, {
        kind: 'remembered',
        entity: 'user',
        attr: 'likes',
        val,
        text: `you love ${val}`,
        sourceShard: 'session.memory',
      }, wave, 'memory.consolidate');
    }
  }

  circuit.applyPatch({ add: added }, { viaOp: 'memory.consolidate', wave });
  return { summary: `consolidated ${added.length} user claims` };
}

/** Deductive reasoning with class-exception detection (non-monotonic cannot vs class). */
export function opSolveDeduce({ circuit, ctx, wave }) {
  const { catalog } = ctx;
  const added = [];
  const ents = getKnownTurnEntities(circuit, catalog);
  const questions = circuit.byType('turn.question').filter((q) => ['verify_ability', 'verify_prop'].includes(attrFirst(q, 'kind')));

  const qToks = collectCircuitTokens(circuit);
  const aquaticBreatheAnimals = [];

  for (const q of questions) {
    const targetVerb = attrFirst(q, 'val', '').toLowerCase();
    for (const ent of ents) {
      const cannot = catalog.getAttr(ent, 'cannot').map((x) => x.toLowerCase());
      const can = catalog.getAttr(ent, 'can').map((x) => x.toLowerCase());
      const cls = catalog.getAttr(ent, 'class')[0] || catalog.getAttr(ent, 'is_a').find((x) => x.toLowerCase().includes('mammal'));
      const habitats = [...catalog.getAttr(ent, 'habitat'), ...catalog.getAttr(ent, 'at'), ...catalog.getAttr(ent, 'lives_in')].map((x) => x.toLowerCase());

      if ((targetVerb === 'breathe' || (qToks.has('breathe') && qToks.has('underwater')))
        && cls?.toLowerCase().includes('mammal')
        && (can.includes('swim') || habitats.some((h) => h.includes('sea') || h.includes('water') || h.includes('ocean')))) {
        aquaticBreatheAnimals.push(ent);
        continue;
      }

      if (targetVerb && cannot.includes(targetVerb)) {
        const entry = ent.attrs.get('cannot').find((x) => x.val.toLowerCase() === targetVerb);
        const bridges = findBridgeForEntity(catalog, ent.displayName);
        const compText = can.length
          ? `${ent.displayName} can ${can.join(' and ')}`
          : (bridges[0] ? attrFirst(bridges[0], 'text') : '');
        addFinding(circuit, added, {
          kind: 'class_exception',
          entity: ent.displayName,
          other: cls || '',
          attr: 'cannot',
          val: targetVerb,
          verdict: 'no',
          text: cls
            ? `No — even though ${ent.displayName} is a ${cls}, ${ent.displayName} cannot ${targetVerb}${compText ? ` (${compText})` : ''}`
            : `No, ${ent.displayName} cannot ${targetVerb}`,
          sourceShard: entry?.shard || 'k.animals',
          sourceWire: entry?.wireId,
          interest: 6.0,
        }, wave, 'solve.deduce');
        if (bridges[0]) {
          addFinding(circuit, added, {
            kind: 'bridge_fact',
            entity: ent.displayName,
            attr: attrFirst(bridges[0], 'attr'),
            val: attrFirst(bridges[0], 'text'),
            text: attrFirst(bridges[0], 'text'),
            sourceShard: 'local:topics-and-preferences',
            sourceWire: bridges[0].id,
            interest: 4.8,
          }, wave, 'solve.deduce');
        }
      } else if (targetVerb && can.includes(targetVerb)) {
        const entry = ent.attrs.get('can').find((x) => x.val.toLowerCase() === targetVerb);
        addFinding(circuit, added, {
          kind: 'deduced_yes',
          entity: ent.displayName,
          attr: 'can',
          val: targetVerb,
          verdict: 'yes',
          text: `Yes, ${ent.displayName} can ${targetVerb}`,
          sourceShard: entry?.shard || 'k.animals',
          sourceWire: entry?.wireId,
          interest: 3.0,
        }, wave, 'solve.deduce');
      }
    }
  }

  if (aquaticBreatheAnimals.length) {
    const uniq = [];
    const seenNames = new Set();
    for (const a of aquaticBreatheAnimals) {
      if (!seenNames.has(a.displayName)) {
        seenNames.add(a.displayName);
        uniq.push(a);
      }
    }
    const names = uniq.length <= 1 ? uniq[0].displayName : `${uniq.slice(0, -1).map((x) => x.displayName).join(', ')} and ${uniq.at(-1).displayName}`;
    addFinding(circuit, added, {
      kind: 'class_exception',
      entity: uniq[0].displayName,
      other: 'mammal',
      attr: 'cannot',
      val: 'breathe underwater',
      verdict: 'no',
      text: `No — even though ${names} live in the ocean, as mammals they breathe air with lungs (through blowholes) and must surface regularly rather than breathing underwater like fish`,
      sourceShard: 'k.kinds+k.animals',
      interest: 6.4,
    }, wave, 'solve.deduce');
  }

  // Also check if another clause in the same turn asked a causal "why" question!
  const whyQs = circuit.byType('turn.question').filter((q) => attrFirst(q, 'kind') === 'why');
  if (whyQs.length) {
    opSolveAbduce({ circuit, ctx, wave, targetAdded: added });
  }

  circuit.applyPatch({ add: added }, { viaOp: 'solve.deduce', wave });
  return { summary: `deduced ${added.length} findings` };
}

/** Abductive / causal explanation ("Why is Mars red?", "Why do penguins have wings?"). */
export function opSolveAbduce({ circuit, ctx, wave, targetAdded = null }) {
  const { catalog } = ctx;
  const added = targetAdded || [];
  const ents = getKnownTurnEntities(circuit, catalog);

  for (const ent of ents) {
    // 1. Check explicit *_why / causal_fact / cause / about fields in sop-knowledge-worlds & k.culture
    for (const [k, entries] of ent.attrs.entries()) {
      if (k.endsWith('_why') || k === 'about' || k === 'causal_fact' || k === 'cause') {
        addFinding(circuit, added, {
          kind: 'explanation',
          entity: ent.displayName,
          attr: k,
          val: entries[0].val,
          text: formatAttrFactText(ent, k, entries[0].val, catalog),
          sourceShard: entries[0].shard,
          sourceWire: entries[0].wireId,
          interest: 5.5,
        }, wave, 'solve.abduce');
      }
    }
    // 2. Check local bridge rules (e.g. wing_adaptation for penguin/ostrich)
    for (const b of findBridgeForEntity(catalog, ent.displayName)) {
      const txt = attrFirst(b, 'text');
      if (!added.some((w) => attrFirst(w, 'text') === txt)) {
        addFinding(circuit, added, {
          kind: 'explanation',
          entity: ent.displayName,
          attr: attrFirst(b, 'attr'),
          val: txt,
          text: txt,
          sourceShard: 'local:topics-and-preferences',
          sourceWire: b.id,
          interest: 5.0,
        }, wave, 'solve.abduce');
      }
    }
  }

  if (!targetAdded) circuit.applyPatch({ add: added }, { viaOp: 'solve.abduce', wave });
  return { summary: `abduced ${added.length} explanations` };
}

/** Multi-hop relational & constraint queries (direct lookup, borders + landlocked filter, parts, etc.). */
export function opQuerySolve({ circuit, ctx, wave }) {
  const { catalog } = ctx;
  // If utility.solve (math, unit conversion, self/meta, practical guide) already answered the turn, skip redundant lookup
  if (circuit.byType('solve.finding').some((f) => ['utility:math', 'utility:units', 'session.self', 'session.meta'].includes(attrFirst(f, 'source_shard')) || attrFirst(f, 'source_shard', '').startsWith('practical/'))) {
    return { summary: 'skipped query.solve (resolved by utility.solve)' };
  }
  const added = [];
  const ents = getKnownTurnEntities(circuit, catalog);
  const unknowns = getUnknownTurnEntities(circuit);
  const questions = circuit.byType('turn.question');

  // If the turn explicitly names an unknown entity (e.g. "zorgblats"), record honest unknown finding first
  for (const u of unknowns) {
    addFinding(circuit, added, {
      kind: 'unknown_entity',
      entity: u,
      text: `I don't have any verified knowledge about "${u}" in my circuits`,
      sourceShard: 'none',
      interest: 1.0,
    }, wave, 'query.solve');
  }

  for (const q of questions) {
    const qKind = attrFirst(q, 'kind');
    if (!['ask_prop', 'ask_def', 'ask_count', 'ask_constraint'].includes(qKind)) continue;
    const askedAttr = attrFirst(q, 'attr');

    if (qKind === 'ask_constraint' && askedAttr === 'landlocked' && ents.length) {
      // Multi-hop query: neighbours of entity -> filter those with landlocked=true
      const base = ents[0];
      const neighbours = catalog.getAttr(base, 'neighbour');
      const landlockedNeighbours = [];
      const seaNeighbours = [];
      for (const nbName of neighbours) {
        const nbEnt = catalog.lookup(nbName);
        if (!nbEnt) continue;
        const ll = catalog.getAttr(nbEnt, 'landlocked')[0];
        if (ll === 'true') landlockedNeighbours.push(nbEnt.displayName);
        else if (ll === 'false') seaNeighbours.push(nbEnt.displayName);
      }
      if (landlockedNeighbours.length) {
        addFinding(circuit, added, {
          kind: 'constraint_match',
          entity: base.displayName,
          attr: 'landlocked_neighbours',
          val: landlockedNeighbours.join(', '),
          text: `among ${base.displayName}'s neighbours, ${landlockedNeighbours.slice(0, -1).join(', ')} and ${landlockedNeighbours.at(-1)} are landlocked (while ${seaNeighbours.join(' and ')} open onto the sea)`,
          sourceShard: 'k.geo/shards/europe-borders',
          interest: 5.2,
        }, wave, 'query.solve');
      }
      continue;
    }

    const wsdTargets = ents.filter((e) => e.types.has('k.wsd.sense'));
    const loopEnts = (wsdTargets.length === 1 && ents.length > 1) ? wsdTargets : ents;

    for (const ent of loopEnts) {
      if (ent.types.has('k.wsd.sense') && ent.attrs.has('detail_fact') && (!askedAttr || !ent.attrs.has(askedAttr))) {
        const dEntries = ent.attrs.get('detail_fact');
        addFinding(circuit, added, {
          kind: 'direct_fact',
          entity: ent.displayName,
          attr: 'detail_fact',
          val: dEntries[0].val,
          text: dEntries[0].val,
          sourceShard: dEntries[0].shard,
          sourceWire: dEntries[0].wireId,
          interest: 6.2,
        }, wave, 'query.solve');
        continue;
      }
      if (askedAttr === 'parts') {
        const parts = catalog.getAttr(ent, 'has');
        if (parts.length) {
          addFinding(circuit, added, {
            kind: 'direct_fact',
            entity: ent.displayName,
            attr: 'has',
            val: parts.join(', '),
            text: formatAttrFactText(ent, 'has', parts, catalog),
            sourceShard: ent.attrs.get('has')[0].shard,
            sourceWire: ent.attrs.get('has')[0].wireId,
            interest: 3.0,
          }, wave, 'query.solve');
        } else {
          addFinding(circuit, added, {
            kind: 'missing_attribute',
            entity: ent.displayName,
            attr: 'parts',
            text: `no listed parts for ${ent.displayName}`,
            sourceShard: 'none',
          }, wave, 'query.solve');
        }
      } else if (askedAttr === 'size_or_area') {
        const key = ['area', 'diameter_about', 'size_about', 'size'].find((k) => ent.attrs.has(k));
        if (key) {
          const entries = ent.attrs.get(key);
          addFinding(circuit, added, {
            kind: 'direct_fact',
            entity: ent.displayName,
            attr: key,
            val: entries[0].val,
            text: formatAttrFactText(ent, key, entries.map((e) => e.val), catalog, entries),
            sourceShard: entries[0].shard,
            sourceWire: entries[0].wireId,
            interest: 3.0,
          }, wave, 'query.solve');
        } else {
          addFinding(circuit, added, {
            kind: 'missing_attribute',
            entity: ent.displayName,
            attr: askedAttr,
            text: `my knowledge circuits don't record the size or area of ${ent.displayName}`,
            sourceShard: 'none',
          }, wave, 'query.solve');
        }
      } else if (askedAttr === 'day_or_orbit') {
        const foundKeys = ['day_hours_about', 'orbit_days_about', 'orbit_years'].filter((k) => ent.attrs.has(k));
        if (foundKeys.length) {
          for (const key of foundKeys) {
            const entries = ent.attrs.get(key);
            addFinding(circuit, added, {
              kind: 'direct_fact',
              entity: ent.displayName,
              attr: key,
              val: entries[0].val,
              text: formatAttrFactText(ent, key, entries.map((e) => e.val), catalog, entries),
              sourceShard: entries[0].shard,
              sourceWire: entries[0].wireId,
              interest: 3.2,
            }, wave, 'query.solve');
          }
        } else {
          addFinding(circuit, added, {
            kind: 'missing_attribute',
            entity: ent.displayName,
            attr: askedAttr,
            text: `my knowledge circuits don't record the day length or orbit of ${ent.displayName}`,
            sourceShard: 'none',
          }, wave, 'query.solve');
        }
      } else if (askedAttr === 'era_or_year') {
        const key = ['year', 'era'].find((k) => ent.attrs.has(k));
        if (key) {
          const entries = ent.attrs.get(key);
          addFinding(circuit, added, {
            kind: 'direct_fact',
            entity: ent.displayName,
            attr: key,
            val: entries.map((e) => e.val).join(', '),
            text: formatAttrFactText(ent, key, entries.map((e) => e.val), catalog, entries),
            sourceShard: entries[0].shard,
            sourceWire: entries[0].wireId,
            interest: 3.8,
          }, wave, 'query.solve');
        } else {
          // No dedicated year/era attribute, but the entity's own gloss may still state the dates
          // ("Nero ... (37-68)"). Answer from the sentence the catalog records rather than abstain.
          const found = lifespanFor(ent, catalog);
          const wanted = found?.died || found?.born;
          if (wanted) {
            const ordered = orderingVerdict({ circuit, ctx, compared: wanted.chron });
            addFinding(circuit, added, {
              kind: 'direct_fact',
              entity: ent.displayName,
              attr: found.died ? 'died' : 'born',
              val: wanted.label,
              verdict: ordered?.verdict,
              text: formatAttrFactText(ent, found.died ? 'died' : 'born', wanted.label, catalog),
              sourceShard: found.shard,
              sourceWire: found.wireId,
              interest: 4.6,
            }, wave, 'query.solve');
          } else {
            addFinding(circuit, added, {
              kind: 'missing_attribute',
              entity: ent.displayName,
              attr: askedAttr,
              text: `my knowledge circuits don't record the exact year or era of ${ent.displayName}`,
              sourceShard: 'none',
            }, wave, 'query.solve');
          }
        }
      } else if (askedAttr === 'death_year' || askedAttr === 'birth_year') {
        // The year a lifespan question asks for is often stated by the entity's OWN gloss or
        // summary ("(37-68)"), so it is read from whichever attribute states a year rather than
        // from a dedicated date slot the catalog does not keep. Nothing is invented: the sentence
        // repeats a date the knowledge already records.
        const found = lifespanFor(ent, catalog);
        const wanted = askedAttr === 'death_year' ? found?.died : found?.born;
        if (wanted) {
          const ordered = orderingVerdict({ circuit, ctx, compared: wanted.chron });
          addFinding(circuit, added, {
            kind: 'direct_fact',
            entity: ent.displayName,
            attr: askedAttr === 'death_year' ? 'died' : 'born',
            val: wanted.label,
            verdict: ordered?.verdict,
            text: formatAttrFactText(ent, askedAttr === 'death_year' ? 'died' : 'born', wanted.label, catalog),
            sourceShard: found.shard,
            sourceWire: found.wireId,
            interest: 4.6,
          }, wave, 'query.solve');
        } else {
          addFinding(circuit, added, {
            kind: 'missing_attribute',
            entity: ent.displayName,
            attr: askedAttr,
            text: `my knowledge circuits don't record the ${askedAttr === 'death_year' ? 'year of death' : 'year of birth'} of ${ent.displayName}`,
            sourceShard: 'none',
          }, wave, 'query.solve');
        }
      } else if (askedAttr === 'general' || askedAttr === 'about') {
        // Return highest-interest facts for "Tell me about Venus" / "What is Romania?" / "What is democracy?"
        const bridges = findBridgeForEntity(catalog, ent.displayName);
        for (const b of bridges) {
          addFinding(circuit, added, {
            kind: 'bridge_fact',
            entity: ent.displayName,
            attr: attrFirst(b, 'attr'),
            val: attrFirst(b, 'text'),
            text: attrFirst(b, 'text'),
            sourceShard: 'local:topics-and-preferences',
            sourceWire: b.id,
            interest: 5.5,
          }, wave, 'query.solve');
        }

        const isDefQuery = qKind === 'ask_def';
        const pickedKeys = new Set();

        // For explicit "What is X?" definition queries, lead with ontological identity (lead_fact / gloss / type / country summary)
        if (isDefQuery && !bridges.length) {
          if (ent.attrs.has('lead_fact')) {
            const entries = ent.attrs.get('lead_fact');
            pickedKeys.add('lead_fact');
            addFinding(circuit, added, {
              kind: 'direct_fact',
              entity: ent.displayName,
              attr: 'lead_fact',
              val: entries[0].val,
              text: formatAttrFactText(ent, 'lead_fact', entries[0].val, catalog, entries),
              sourceShard: entries[0].shard,
              sourceWire: entries[0].wireId,
              interest: 5.4,
            }, wave, 'query.solve');
          } else if (ent.attrs.has('gloss')) {
            const entries = ent.attrs.get('gloss');
            pickedKeys.add('gloss');
            addFinding(circuit, added, {
              kind: 'direct_fact',
              entity: ent.displayName,
              attr: 'gloss',
              val: entries[0].val,
              text: formatAttrFactText(ent, 'gloss', entries[0].val, catalog, entries),
              sourceShard: entries[0].shard,
              sourceWire: entries[0].wireId,
              interest: 5.2,
            }, wave, 'query.solve');
          } else if (ent.types.has('k.geo.country')) {
            const cont = catalog.getAttr(ent, 'continent')[0];
            const cap = catalog.getAttr(ent, 'capital')[0];
            const defParts = [cont ? `a country in ${cont}` : 'a country'];
            if (cap) defParts.push(`whose capital is ${cap}`);
            if (cont) pickedKeys.add('continent');
            if (cap) pickedKeys.add('capital');
            addFinding(circuit, added, {
              kind: 'direct_fact',
              entity: ent.displayName,
              attr: 'class',
              val: cont || 'country',
              text: `${ent.displayName} is ${defParts.join(' ')}`,
              sourceShard: [...ent.shards][0] || 'k.geo',
              interest: 5.2,
            }, wave, 'query.solve');
          } else {
            const defKey = ['instance_of', 'class', 'kind', 'is_a'].find((k) => ent.attrs.has(k));
            if (defKey) {
              const entries = ent.attrs.get(defKey);
              pickedKeys.add(defKey);
              addFinding(circuit, added, {
                kind: 'direct_fact',
                entity: ent.displayName,
                attr: defKey,
                val: entries[0].val,
                text: formatAttrFactText(ent, defKey, [entries[0].val], catalog, entries),
                sourceShard: entries[0].shard,
                sourceWire: entries[0].wireId,
                interest: 4.8,
              }, wave, 'query.solve');
            }
          }
        }

        const candidates = [];
        for (const [k, entries] of ent.attrs.entries()) {
          if (pickedKeys.has(k)) continue;
          if (isDefQuery && ['cannot', 'part_of', 'formal'].includes(k)) continue;
          if ((pickedKeys.has('gloss') || pickedKeys.has('lead_fact')) && ['instance_of', 'is_a', 'class', 'kind', 'summary', 'gloss'].includes(k)) continue;
          candidates.push({
            k,
            entries,
            text: formatAttrFactText(ent, k, entries.map((e) => e.val), catalog, entries),
            score: catalog.scoreFactInterest(ent, k, entries[0]),
          });
        }
        candidates.sort((a, b) => b.score - a.score);
        const remainingSlots = isDefQuery && pickedKeys.size ? 1 : 2;
        for (const c of candidates.slice(0, remainingSlots)) {
          addFinding(circuit, added, {
            kind: 'direct_fact',
            entity: ent.displayName,
            attr: c.k,
            val: c.entries.map((e) => e.val).join(', '),
            text: c.text,
            sourceShard: c.entries[0].shard,
            sourceWire: c.entries[0].wireId,
            interest: c.score,
          }, wave, 'query.solve');
        }
      } else if (askedAttr === 'cause' || askedAttr === 'effect') {
        const key = askedAttr === 'cause'
          ? ['cause', 'causal_fact', 'detail_fact'].find((k) => ent.attrs.has(k))
          : ['effect', 'causal_fact', 'detail_fact'].find((k) => ent.attrs.has(k));
        if (key) {
          const entries = ent.attrs.get(key);
          addFinding(circuit, added, {
            kind: 'direct_fact',
            entity: ent.displayName,
            attr: key,
            val: entries.map((e) => e.val).join(', '),
            text: formatAttrFactText(ent, key, entries.map((e) => e.val), catalog, entries),
            sourceShard: entries[0].shard,
            sourceWire: entries[0].wireId,
            interest: 4.4,
          }, wave, 'query.solve');
        } else {
          addFinding(circuit, added, {
            kind: 'missing_attribute',
            entity: ent.displayName,
            attr: askedAttr,
            text: `my knowledge circuits don't record the ${askedAttr} of ${ent.displayName}`,
            sourceShard: 'none',
          }, wave, 'query.solve');
        }
      } else if (askedAttr && (ent.attrs.has(askedAttr) || ent.attrs.has(`${askedAttr}_about`))) {
        const resolvedAttr = ent.attrs.has(askedAttr) ? askedAttr : `${askedAttr}_about`;
        const entries = ent.attrs.get(resolvedAttr);
        addFinding(circuit, added, {
          kind: 'direct_fact',
          entity: ent.displayName,
          attr: resolvedAttr,
          val: entries.map((e) => e.val).join(', '),
          answerTo: resolvedAttr === askedAttr && entries.length === 1 ? q.id : undefined,
          text: formatAttrFactText(ent, resolvedAttr, entries.map((e) => e.val), catalog, entries),
          sourceShard: entries[0].shard,
          sourceWire: entries[0].wireId,
          interest: 3.5,
        }, wave, 'query.solve');
      } else if (askedAttr) {
        addFinding(circuit, added, {
          kind: 'missing_attribute',
          entity: ent.displayName,
          attr: askedAttr,
          text: askedAttr === 'eats'
            ? `my knowledge circuits don't record what ${ent.displayName} eats`
            : `my knowledge circuits don't record the ${askedAttr.replaceAll('_', ' ')} of ${ent.displayName}`,
          sourceShard: 'none',
        }, wave, 'query.solve');
      }
    }
  }

  // Fallback to real-chat practical/TruthfulQA .sop shards when no entity answer or missing_attribute appeared
  const realHits = added.filter((w) => attrFirst(w, 'kind') !== 'unknown_entity' && attrFirst(w, 'kind') !== 'missing_attribute');
  const missingFindings = added.filter((w) => attrFirst(w, 'kind') === 'missing_attribute');
  if (questions.length > 0 && !realHits.length && !unknowns.length) {
    const tokens = [...collectCircuitTokens(circuit)];
    const q = questions[0];
    const qKind = q ? attrFirst(q, 'kind', 'general') : 'general';
    const qType = qKind === 'why' ? 'why' : (qKind === 'how_works' ? 'how' : (qKind === 'ask_tips' ? 'tips' : 'what'));
    const qaMatches = catalog.matchPracticalQa({ tokens, qType, limit: 1 });
    if (qaMatches.length) {
      const m = qaMatches[0];
      const qLow = String(m.question || '').toLowerCase();
      const kwSet = new Set(m.keywords || []);
      const coversMissingEntity = !missingFindings.length || (
        m.matchedCount >= 2
        && missingFindings.every((mf) => {
          const entLow = attrFirst(mf, 'entity', '').toLowerCase();
          if (!entLow) return false;
          const stem = (entLow.length >= 4 && entLow.endsWith('y')) ? entLow.slice(0, -1) : entLow;
          return qLow.includes(entLow) || qLow.includes(stem) || kwSet.has(entLow) || kwSet.has(stem);
        })
      );
      if (coversMissingEntity) {
        // Clear spurious missing_attribute only when a strong practical/TruthfulQA wire targets the asked entity directly
        for (let i = added.length - 1; i >= 0; i--) {
          if (attrFirst(added[i], 'kind') === 'missing_attribute') added.splice(i, 1);
        }
        const mythNote = m.myth ? ` (a common misconception is "${stripTrailingDot(m.myth)}")` : '';
        const fullText = `${stripTrailingDot(m.answer)}${m.detail ? `. ${stripTrailingDot(m.detail)}` : ''}${mythNote}`;
        addFinding(circuit, added, {
          kind: 'direct_fact',
          entity: m.topic,
          attr: m.category,
          val: m.answer,
          text: fullText,
          sourceShard: m.shardId,
          sourceWire: m.wireId,
          interest: 6.4,
        }, wave, 'query.solve');
      }
    }
  }

  circuit.applyPatch({ add: added }, { viaOp: 'query.solve', wave });
  return { summary: `resolved ${added.length} query findings` };
}

/** Multi-attribute comparison & shared-trait discovery between 2+ entities. */
export function opSolveCompare({ circuit, ctx, wave }) {
  const { catalog } = ctx;
  const added = [];
  const ents = getKnownTurnEntities(circuit, catalog);
  if (ents.length < 2) {
    circuit.applyPatch({ add: added }, { viaOp: 'solve.compare', wave });
    return { summary: 'fewer than 2 known entities to compare' };
  }

  const [a, b] = ents;
  const qKind = attrFirst(circuit.byType('turn.question')[0], 'kind', 'compare_diff');

  // Shared attributes/values
  const sharedTexts = [];
  for (const [k, entriesA] of a.attrs.entries()) {
    if (!b.attrs.has(k)) continue;
    const valsA = entriesA.map((x) => x.val);
    const valsB = b.attrs.get(k).map((x) => x.val);
    const overlap = valsA.filter((v) => valsB.includes(v));
    if (overlap.length) {
      if (k === 'cannot') sharedTexts.push(`neither ${a.displayName} nor ${b.displayName} can ${overlap.join(' or ')}`);
      else if (k === 'can') sharedTexts.push(`both ${a.displayName} and ${b.displayName} can ${overlap.join(' and ')}`);
      else if (k === 'eats') sharedTexts.push(`both eat ${overlap.join(' and ')}`);
      else if (k === 'habitat' || k === 'at') sharedTexts.push(`both live in ${overlap.join(' and ')}`);
      else if (k === 'continent') sharedTexts.push(`both are in ${overlap[0]}`);
      else if (k === 'landlocked') sharedTexts.push(overlap[0] === 'false' ? `both ${a.displayName} and ${b.displayName} have sea coastline` : `both are landlocked`);
    }
  }

  // Contrasts (numeric & categorical)
  const diffTexts = [];
  const numKeys = [
    ['diameter_about', 'km across', 'is wider'],
    ['population', 'people', 'is more populous'],
    ['area', 'km²', 'is larger by area'],
    ['legs', 'legs', 'has more legs'],
    ['moons', 'moons', 'has more moons'],
  ];
  for (const [k, unit, verbPhrase] of numKeys) {
    const va = Number(catalog.getAttr(a, k)[0]);
    const vb = Number(catalog.getAttr(b, k)[0]);
    if (!Number.isNaN(va) && !Number.isNaN(vb) && va !== vb) {
      const bigger = va > vb ? a.displayName : b.displayName;
      const smaller = va > vb ? b.displayName : a.displayName;
      const hi = Math.max(va, vb);
      const lo = Math.min(va, vb);
      const ratio = lo > 0 ? (hi / lo) : 0;
      const ratioNote = ratio >= 2 ? ` (roughly ${ratio.toFixed(1)}x)` : '';
      diffTexts.push(`${bigger} ${verbPhrase} than ${smaller}${ratioNote}: ${hi.toLocaleString('en-US')} ${unit} vs. ${lo.toLocaleString('en-US')}`);
    }
  }
  const classA = catalog.getAttr(a, 'class')[0];
  const classB = catalog.getAttr(b, 'class')[0];
  if (classA && classB && classA !== classB) {
    diffTexts.push(`${a.displayName} is a ${classA} while ${b.displayName} is a ${classB}`);
  }
  const contA = catalog.getAttr(a, 'continent')[0];
  const contB = catalog.getAttr(b, 'continent')[0];
  if (contA && contB && contA !== contB) {
    diffTexts.push(`${a.displayName} is in ${contA} (capital ${catalog.getAttr(a, 'capital')[0] || '?'}) whereas ${b.displayName} is in ${contB} (capital ${catalog.getAttr(b, 'capital')[0] || '?'})`);
  }

  // Cultural / technical concept comparison (summary, lead_fact, field, era, creator)
  if (!diffTexts.length && (a.types.has('k.culture.item') || b.types.has('k.culture.item'))) {
    const pickLine = (e) => catalog.getAttr(e, 'summary')[0] || catalog.getAttr(e, 'lead_fact')[0] || catalog.getAttr(e, 'field').slice(0, 2).join(', ');
    const dA = pickLine(a);
    const dB = pickLine(b);
    if (dA && dB) {
      diffTexts.push(`${a.displayName} is ${dA.endsWith('.') ? dA.slice(0, -1) : dA}, whereas ${b.displayName} is ${dB.endsWith('.') ? dB.slice(0, -1) : dB}`);
    }
    const fA = catalog.getAttr(a, 'field');
    const fB = catalog.getAttr(b, 'field');
    const sharedField = fA.find((x) => fB.includes(x));
    if (sharedField) sharedTexts.push(`both belong to ${sharedField}`);
    const eA = catalog.getAttr(a, 'era');
    const eB = catalog.getAttr(b, 'era');
    const sharedEra = eA.find((x) => eB.includes(x));
    if (sharedEra) sharedTexts.push(`both belong to ${sharedEra}`);
  }

  if (qKind === 'compare_shared' && sharedTexts.length) {
    addFinding(circuit, added, {
      kind: 'comparison_shared',
      entity: a.displayName,
      other: b.displayName,
      text: sharedTexts.slice(0, 3).join('; '),
      sourceShard: [...a.shards][0] || 'k.animals',
      interest: 5.0,
    }, wave, 'solve.compare');
  }
  if (diffTexts.length) {
    addFinding(circuit, added, {
      kind: 'comparison_contrast',
      entity: a.displayName,
      other: b.displayName,
      text: diffTexts.slice(0, 2).join('; '),
      sourceShard: [...a.shards][0] || 'k.animals',
      interest: 4.5,
    }, wave, 'solve.compare');
  } else if (sharedTexts.length && qKind !== 'compare_shared') {
    addFinding(circuit, added, {
      kind: 'comparison_shared',
      entity: a.displayName,
      other: b.displayName,
      text: sharedTexts.slice(0, 2).join('; '),
      sourceShard: [...a.shards][0] || 'k.animals',
      interest: 4.2,
    }, wave, 'solve.compare');
  }

  circuit.applyPatch({ add: added }, { viaOp: 'solve.compare', wave });
  return { summary: `compared ${a.displayName} vs ${b.displayName} (${added.length} findings)` };
}

/** Counterfactual what-if reasoning via temporary circuit fork + property transfer. */
export function opSolveHypothetical({ circuit, ctx, wave }) {
  const { catalog } = ctx;
  const ents = getKnownTurnEntities(circuit, catalog);
  const added = [];

  if (ents.length >= 2) {
    // Prefer two entities of the same ontological domain (e.g., Earth & Saturn both k.space.body)
    let target = ents[0];
    let donor = ents.slice(1).find((e) => [...e.types].some((t) => target.types.has(t))) || ents[1];
    const hypo = circuit.fork();
    const donorRings = catalog.getAttr(donor, 'rings')[0];
    const targetRings = catalog.getAttr(target, 'rings')[0];
    const donorMoons = catalog.getAttr(donor, 'moons_about')[0] || catalog.getAttr(donor, 'moons')[0];
    const targetMoons = catalog.getAttr(target, 'moons')[0];

    if (donorRings === 'true' && targetRings === 'false') {
      const simWire = hypo.makeWire('hypo1', 'hypo.state', {
        entity: target.displayName,
        borrowed_from: donor.displayName,
        rings: 'true',
      }, { entity: 'atom', borrowed_from: 'atom', rings: 'atom' });
      hypo.addWire(simWire);

      addFinding(circuit, added, {
        kind: 'hypothetical_result',
        entity: target.displayName,
        other: donor.displayName,
        text: `Normally ${target.displayName} has no rings and just ${targetMoons || '1'} moon, unlike ${donor.displayName} (which has rings and about ${donorMoons || 'many'} moons)`,
        sourceShard: 'k.space/shards/solar-system',
        interest: 5.0,
      }, wave, 'solve.hypothetical');
      addFinding(circuit, added, {
        kind: 'hypothetical_projection',
        entity: target.displayName,
        other: donor.displayName,
        text: `in that what-if scenario, ${target.displayName} would have a bright ring system circling its equator like ${donor.displayName}, changing how sunlight illuminates its sky`,
        sourceShard: 'hypothetical:fork',
        interest: 4.5,
      }, wave, 'solve.hypothetical');
    } else {
      addFinding(circuit, added, {
        kind: 'hypothetical_result',
        entity: target.displayName,
        other: donor.displayName,
        text: `imagining ${target.displayName} with traits of ${donor.displayName} blends two different worlds from our facts`,
        sourceShard: 'hypothetical:fork',
        interest: 3.5,
      }, wave, 'solve.hypothetical');
    }
  }

  circuit.applyPatch({ add: added }, { viaOp: 'solve.hypothetical', wave });
  return { summary: `what-if simulation yielded ${added.length} findings` };
}

/** Relevance + interest weighted random sampling to keep replies fresh, insightful, and non-boring. */
export function opExploreSerendipity({ circuit, ctx, wave }) {
  const { catalog, rng, session } = ctx;
  const added = [];
  const saidSet = new Set((session.said || []).map((s) => `${s.entity}|${s.key}|${s.val}`));
  const alreadyTexts = new Set(circuit.byType('solve.finding').map((f) => attrFirst(f, 'text', '').toLowerCase()));

  let ents = getKnownTurnEntities(circuit, catalog);
  if (!ents.length && session.focus?.length) {
    const fEnt = catalog.lookup(session.focus[0]);
    if (fEnt) ents = [fEnt];
  }

  // Declarative topic.seed lookup using circuit syntax tokens (zero hardcoded regexes)
  const turnTokens = collectCircuitTokens(circuit);
  const extraPool = [];
  for (const seedWire of catalog.topicSeeds || []) {
    const triggers = attrValues(seedWire, 'trigger').map((t) => t.toLowerCase());
    if (triggers.some((t) => turnTokens.has(t))) {
      for (const candidate of attrValues(seedWire, 'entity')) {
        const e = catalog.lookup(candidate);
        if (e) extraPool.push(e);
      }
    }
  }

  const candidateEntities = [...new Map([...ents, ...extraPool].map((e) => [e.key, e])).values()];
  const factPool = [];

  for (const ent of candidateEntities) {
    // Include local bridges with high weight
    for (const b of findBridgeForEntity(catalog, ent.displayName)) {
      const attr = attrFirst(b, 'attr');
      const txt = attrFirst(b, 'text');
      if (!saidSet.has(`${ent.displayName}|${attr}|${txt}`) && !alreadyTexts.has(txt.toLowerCase())) {
        factPool.push({
          entity: ent.displayName,
          key: attr,
          val: txt,
          text: txt,
          shard: 'local:topics-and-preferences',
          wireId: b.id,
          weight: 5.5,
        });
      }
    }

    for (const [k, entries] of ent.attrs.entries()) {
      if (['kind_of', 'at', 'order', 'size_rank', 'enharmonic', 'pitch_class'].includes(k)) continue;
      if (entries[0]?.type === 'k.actions.action' && !ents.some((x) => x.key === ent.key)) continue;
      if (entries[0]?.type === 'k.people.role' && !ents.some((x) => x.key === ent.key)) continue;
      if (entries[0]?.type === 'k.music.note' && !ents.some((x) => x.key === ent.key)) continue;
      const valSummary = entries.map((e) => e.val).join(', ');
      if (saidSet.has(`${ent.displayName}|${k}|${valSummary}`)) continue;
      const text = formatAttrFactText(ent, k, entries.map((e) => e.val), catalog, entries);
      if (alreadyTexts.has(text.toLowerCase())) continue;

      let w = catalog.scoreFactInterest(ent, k, entries[0]);
      // Boost entities explicitly named in the turn over secondary pool entities
      if (ents.some((x) => x.key === ent.key)) w *= 1.5;
      factPool.push({
        entity: ent.displayName,
        key: k,
        val: valSummary,
        text,
        shard: entries[0].shard,
        wireId: entries[0].wireId,
        weight: w,
      });
    }
  }

  const picks = rng.sampleWeightedWithoutReplacement(factPool, 2, (item) => item.weight);
  for (const p of picks) {
    addFinding(circuit, added, {
      kind: 'serendipity',
      entity: p.entity,
      attr: p.key,
      val: p.val,
      text: p.text,
      sourceShard: p.shard,
      sourceWire: p.wireId,
      interest: p.weight,
    }, wave, 'explore.serendipity');
  }

  circuit.applyPatch({ add: added }, { viaOp: 'explore.serendipity', wave });
  return { summary: `sampled ${added.length} serendipitous facts from ${factPool.length} candidates` };
}

/** Default open-chat solver when intent is undecided: bridges sampled world facts with conversational warmth. */
export function opSolveOpenChat({ circuit, ctx, wave }) {
  const { catalog, session, rng } = ctx;
  const existing = circuit.byType('solve.finding').filter((f) => attrFirst(f, 'kind') !== 'remembered');
  const added = [];

  // If serendipity already populated findings, add a gentle associative angle if helpful (e.g., Europe travel pick or music key pairing)
  if (!existing.length) {
    // Broad fallback from loaded catalog entities if turn had no direct entity
    const all = catalog.allEntities();
    if (all.length) {
      const ent = rng.pickWeighted(all, (e) => e.attrs.size);
      if (ent) {
        const entries = [...ent.attrs.entries()][0];
        if (entries) {
          addFinding(circuit, added, {
            kind: 'serendipity',
            entity: ent.displayName,
            attr: entries[0],
            val: entries[1][0].val,
            text: formatAttrFactText(ent, entries[0], entries[1].map((x) => x.val), catalog),
            sourceShard: entries[1][0].shard,
            interest: 2.0,
          }, wave, 'solve.open_chat');
        }
      }
    }
  }

  // Declarative bridge.insight tie-ins (e.g., A minor <-> C major) matched against syntax tokens
  const turnTokens = collectCircuitTokens(circuit);
  for (const ins of catalog.bridgeInsights || []) {
    const triggers = attrValues(ins, 'trigger').map((t) => t.toLowerCase());
    const coTriggers = attrValues(ins, 'co_trigger').map((t) => t.toLowerCase());
    if (!triggers.some((t) => turnTokens.has(t)) || !coTriggers.some((t) => turnTokens.has(t))) continue;
    const entName = attrFirst(ins, 'entity');
    const ent = catalog.lookup(entName);
    if (ent && !existing.some((f) => attrFirst(f, 'entity') === ent.displayName)) {
      const rel = catalog.getAttr(ent, 'relative')[0];
      const chords = catalog.getAttr(ent, 'chord').slice(0, 4).join(', ');
      if (rel) {
        addFinding(circuit, added, {
          kind: 'open_insight',
          entity: ent.displayName,
          attr: 'relative',
          val: rel,
          text: `${ent.displayName} shares the exact same notes as ${rel} and naturally pairs chords like ${chords}`,
          sourceShard: attrFirst(ins, 'shard', 'k.music/shards/keys'),
          interest: 4.5,
        }, wave, 'solve.open_chat');
      }
    }
  }

  if (added.length) circuit.applyPatch({ add: added }, { viaOp: 'solve.open_chat', wave });
  return { summary: `open_chat added ${added.length} insight wires` };
}

/** Cross-domain bridge linking current turn topics with user's long-term memory likes. */
export function opMemoryBridge({ circuit, ctx, wave }) {
  const { catalog, session, rng } = ctx;
  const likes = session.memory?.likes || [];
  if (!likes.length) return { summary: 'no memory likes' };

  const turnEnts = getKnownTurnEntities(circuit, catalog);
  const turnTokens = collectCircuitTokens(circuit);
  const added = [];
  const candidates = [];

  for (const like of likes) {
    if (turnEnts.some((e) => e.key === like.toLowerCase())) continue; // skip if already foregrounded
    catalog.ensureWordLoaded(like);

    // Bridge 1: declarative bridge.assoc rules in topics-and-preferences.sop
    for (const assoc of catalog.bridgeAssocs || []) {
      const triggers = attrValues(assoc, 'trigger').map((t) => t.toLowerCase());
      const memLikes = attrValues(assoc, 'memory_like').map((t) => t.toLowerCase());
      if (triggers.some((t) => turnTokens.has(t)) && memLikes.includes(like.toLowerCase())) {
        const targetName = attrFirst(assoc, 'entity');
        const targetEnt = catalog.lookup(targetName);
        if (targetEnt) {
          candidates.push({
            memoryTopic: like,
            entity: targetEnt.displayName,
            attr: 'about',
            val: catalog.getAttr(targetEnt, 'about')[0] || attrFirst(assoc, 'text'),
            text: attrFirst(assoc, 'text'),
            shard: attrFirst(assoc, 'shard', 'local:topics-and-preferences'),
            weight: 20.0,
          });
        }
      }
    }

    // Bridge 2: shared attribute values across any entity in turn and liked entity
    const likeEnt = catalog.lookup(like);
    if (likeEnt && turnEnts.length) {
      for (const te of turnEnts) {
        for (const [k, entries] of te.attrs.entries()) {
          if (likeEnt.attrs.has(k)) {
            const valsA = entries.map((x) => x.val);
            const valsB = likeEnt.attrs.get(k).map((x) => x.val);
            const common = valsA.filter((v) => valsB.includes(v));
            if (common.length && !['kind_of', 'at'].includes(k)) {
              candidates.push({
                memoryTopic: likeEnt.displayName,
                entity: te.displayName,
                attr: k,
                val: common[0],
                text: `just like ${likeEnt.displayName}, ${te.displayName} also shares ${k}: ${common[0]}`,
                shard: entries[0].shard,
                weight: 4.5,
              });
            }
          }
        }
      }
    }
  }

  if (candidates.length) {
    const pick = rng.pickWeighted(candidates, (c) => c.weight);
    addFinding(circuit, added, {
      kind: 'memory_bridge',
      entity: pick.entity,
      other: pick.memoryTopic,
      attr: pick.attr,
      val: pick.val,
      text: pick.text,
      sourceShard: pick.shard,
      interest: pick.weight,
    }, wave, 'memory.bridge');
    circuit.applyPatch({ add: added }, { viaOp: 'memory.bridge', wave });
  }

  return { summary: `memory bridge candidates=${candidates.length}, added=${added.length}` };
}

/** Honest abstention when no grounded answer exists (zero hallucination). */
export function opSolveHonestUnknown({ circuit, ctx, wave }) {
  const { catalog } = ctx;
  const unknowns = getUnknownTurnEntities(circuit);
  const ents = getKnownTurnEntities(circuit, catalog);
  const added = [];

  // Keep unknown_entity finding, and if there's also a known entity in the same question (e.g., Mars),
  // offer one verified fact about that known entity without ever inventing anything for the unknown one.
  if (unknowns.length && ents.length) {
    const ent = ents[0];
    const entries = ent.attrs.get('colour_why') || ent.attrs.get('kind') || [...ent.attrs.values()][0];
    const key = ent.attrs.has('colour_why') ? 'colour_why' : (ent.attrs.has('kind') ? 'kind' : [...ent.attrs.keys()][0]);
    if (entries?.length) {
      addFinding(circuit, added, {
        kind: 'known_anchor',
        entity: ent.displayName,
        attr: key,
        val: entries[0].val,
        text: formatAttrFactText(ent, key, entries[0].val, catalog),
        sourceShard: entries[0].shard,
        interest: 3.0,
      }, wave, 'solve.honest_unknown');
    }
  }

  if (added.length) circuit.applyPatch({ add: added }, { viaOp: 'solve.honest_unknown', wave });
  return { summary: `honest_unknown anchored=${added.length}` };
}
