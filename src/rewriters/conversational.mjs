import { attrFirst, attrValues } from '../core/sop.mjs';
import { isStandaloneFact } from '../knowledge/standalone-fact.mjs';
import { splitSentencesClean } from '../nlu/reader.mjs';
import { wordTokens } from './text-tools.mjs';
import { loadOpCapabilities } from './planner.mjs';
import { formatAttrFactText } from './solvers.mjs';
import { recentPatternIds, renderPolicyMove } from './transforms.mjs';

/**
 * Conversational-competence ops (M7): answer what is understood.
 *
 * A creative request, a knowledge-introspection request, a comparison that cannot be grounded and
 * an explicit topic switch are answered by these ops. Each one publishes DATA (`solve.finding`)
 * and, when the sentence is not a plain fact, realizes it through `discourse.pattern` data via
 * `renderPolicyMove`, so the wording lives in knowledge/rules/discourse/patterns.sop and rotating
 * patterns / tone preferences apply like every other move. No strategy knows these ops exist: the
 * goal layer expands a skeleton step onto one of them (knowledge/rules/plan/goal-maps.sop) and
 * `intent.dispatch` runs it inside the common chat path.
 */

/** The attribute prefix a comparison finding carries (`solve.compare` names it that way). */
const COMPARE_ATTR_PREFIX = 'compare';

const ROLE_ATTR = { arc: 'string', opening: 'string', protagonist: 'string', answer_to: 'ref', kind: 'atom', entity: 'atom', other: 'atom', attr: 'atom', val: 'string', verdict: 'atom', text: 'string', topic: 'string', facts: 'string', domains: 'string', count: 'string', nearest: 'string', source_shard: 'string', source_wire: 'atom', source_op: 'atom', interest: 'atom' };

function addFinding(circuit, wave, viaOp, attrs) {
  const plain = {};
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === '') continue;
    plain[k] = String(v);
  }
  const wire = circuit.makeWire(circuit.nextId('sf'), 'solve.finding', plain, ROLE_ATTR);
  circuit.applyPatch({ add: [wire] }, { viaOp, wave });
  return wire;
}

/**
 * The turn.intent that asked for the step an op is executing.
 *
 * Read from the PLAN, never from the detection data: the step carries `serves_intent` (set by
 * `goal.synthesize` from knowledge/rules/plan/goal-maps.sop), so an op asks the plan who asked for
 * it. A caller with no step (a hand-built fixture circuit) falls back to the primary goal's own
 * `intents` list, then to the turn's first intent. Intent patterns therefore never name a
 * capability — the goal map is the only place a route is chosen.
 */
function capabilityIntent(circuit, stepWire = null) {
  const ref = stepWire ? attrFirst(stepWire, 'serves_intent', '') : '';
  if (ref) {
    const wire = circuit.get(String(ref).replace(/^\$/, ''));
    if (wire) return wire;
  }
  const ids = attrValues(circuit.byType('plan.goal')[0], 'intents').map((id) => String(id).replace(/^\$/, ''));
  const intents = circuit.byType('turn.intent');
  return intents.find((w) => ids.includes(w.id)) || intents[0] || null;
}

/**
 * The topic a turn names, as a phrase: the `surface` of every entity wire, in turn order. A switch
 * command ("switch to X") names its topic as one phrase even when the tokenizer splits it, so the
 * joined phrase is the first candidate the ops try before they fall back to a single entity.
 */
function namedSurfaces(circuit) {
  return circuit.byType('turn.entity')
    .map((w) => attrFirst(w, 'surface', '') || attrFirst(w, 'name', ''))
    .filter(Boolean);
}

/** Render a discourse move through the shared pattern store; null when no pattern exists. */
function render(circuit, ctx, move, slots = {}, conditions = []) {
  return renderPolicyMove({
    realizer: ctx.realizer || null,
    move,
    rng: ctx.rng || null,
    slots,
    conditions,
    used: recentPatternIds(ctx.session || {}, 6),
    tone: ctx.prefs?.get ? ctx.prefs.get('tone', null) : null,
  });
}

/** The fact keys a narrative is woven from, most identity-bearing first. */
const NARRATIVE_KEYS = ['lead_fact', 'gloss', 'summary', 'instance_of', 'detail_fact', 'causal_fact', 'era', 'country', 'field', 'notable_work'];

/**
 * The fact CLAUSES the catalog holds about an entity, in the order a short narrative would say
 * them. The wording comes from the shared fact-phrasing table (`formatAttrFactText`), the same one
 * a direct answer uses, so a composed sentence and an answered one state the same thing. A clause
 * is clipped to its FIRST sentence: a catalog gloss may itself chain several clauses with
 * semicolons, and a short piece states one fact per clause rather than splicing a whole gloss in.
 */
function narrativeClauses(catalog, ent) {
  const out = [];
  const seen = new Set();
  for (const key of NARRATIVE_KEYS) {
    const entries = ent.attrs.get(key);
    if (!entries?.length) continue;
    const formatted = String(formatAttrFactText(ent, key, entries.map((e) => e.val), catalog, entries)).trim();
    const text = clipToFirstSentence(formatted);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
    if (out.length >= 3) break;
  }
  return out;
}

/** One clause = one sentence: the first sentence of the formatted fact, without its terminator. */
function clipToFirstSentence(text) {
  const first = splitSentencesClean(text)[0] || text;
  let end = first.length;
  while (end > 0) {
    const ch = first[end - 1];
    if (ch === '.' || ch === ';' || ch === ':' || ch === ',' || ch === '!' || ch === '?' || ch === ' ' || ch === '\t') end -= 1;
    else break;
  }
  return first.slice(0, end);
}

/**
 * Join narrative clauses with the connector the pattern data offers (never a code-level string).
 * Each clause keeps its own capitalization: a clause starts with the entity's name, which is a
 * proper noun, so lowering its first letter would glue the connector onto it ("andvenus").
 */
function joinClauses(ctx, clauses) {
  const connector = renderPolicyMove({
    realizer: ctx.realizer || null,
    move: 'fact_connector',
    rng: ctx.rng || null,
    used: new Set(),
    conditions: [],
  });
  const sep = connector?.text ?? ', and ';
  return clauses
    .map((c, i) => (i === 0 ? c : `${sep}${needsSpace(sep, c) ? ' ' : ''}${c}`))
    .join('');
}

/**
 * A connector and the clause after it are two words unless the connector already ends in space or
 * the clause begins with punctuation: the pattern's own text is trimmed (`", and "` → `", and"`),
 * so the space between the two has to be restored here rather than baked into every pattern.
 */
function needsSpace(sep, clause) {
  const last = sep.slice(-1);
  const first = clause.slice(0, 1);
  if (!last || !first) return false;
  if (last === ' ' || last === '\t') return false;
  if (first === ' ' || first === '\t') return false;
  const code = first.codePointAt(0) ?? 0;
  if (code >= 48 && code <= 57) return true; // 0-9
  if (code >= 65 && code <= 90) return true; // A-Z
  if (code >= 97 && code <= 122) return true; // a-z
  return code >= 0x00c0 && code <= 0x024f; // accented Latin letters
}

const startsCapitalized = (value) => {
  const first = Array.from(value)[0];
  return Boolean(first && first === first.toUpperCase() && first !== first.toLowerCase());
};

const isCastName = (value) => startsCapitalized(value) && Array.from(value).every((char) =>
  char === ' ' || char === '-' || char === "'" || char.toUpperCase() !== char.toLowerCase());

const WORDS_PER_STORY_PAGE = 250;
const STORY_BEATS = [
  ['story_setup'],
  ['story_problem', 'story_complication'],
  ['story_search', 'story_action', 'story_response', 'story_aftermath'],
  ['story_outcome', 'story_epilogue'],
];
const CORE_STORY_MOVES = new Set(['story_problem', 'story_action', 'story_outcome']);

function wordCount(text) {
  return wordTokens(text).length;
}

// Choose prefixes of optional scenes to keep their sentence order and fit the budget.
function sizeStory(paragraphs, target) {
  const beats = paragraphs.flat();
  const coreSize = beats.filter((beat) => beat.core).reduce((count, beat) => count + wordCount(beat.text), 0);
  const budget = Math.max(0, target - coreSize);
  if (!budget) return paragraphs.map((p) => p.filter((b) => b.core).map((b) => b.text).join(' ')).filter(Boolean);
  const options = beats.filter((beat) => !beat.core).map((beat) => {
    const sentences = splitSentencesClean(beat.text);
    return ['', ...sentences.map((_, i) => sentences.slice(0, i + 1).join(' '))];
  });
  let sizes = new Map([[0, []]]);
  for (const variants of options) {
    const next = new Map();
    for (const [size, texts] of sizes) {
      for (const variant of variants) {
        const words = size + wordCount(variant);
        const candidate = [...texts, variant];
        if (!next.has(words) || candidate.filter(Boolean).length > next.get(words).filter(Boolean).length) {
          next.set(words, candidate);
        }
      }
    }
    sizes = next;
  }
  const [, selected] = [...sizes].reduce((best, entry) =>
    Math.abs(entry[0] - budget) < Math.abs(best[0] - budget) ? entry : best);
  let optional = 0;
  return paragraphs.map((p) => p.map((b) => b.core ? b.text : selected[optional++]).filter(Boolean).join(' ')).filter(Boolean);
}

/**
 * `text.compose` — compose from the roles the narrative intent bound. A bare
 * catalog topic can supply a grounded account, while an explicitly fictional
 * premise supplies a protagonist and a sequence of invented events.
 */
export function opTextCompose({ circuit, ctx, wave, args = {}, stepWire = null }) {
  const { catalog } = ctx;
  const intent = capabilityIntent(circuit, stepWire);
  const style = args.style || attrFirst(intent, 'arg.style', '');
  const mode = attrFirst(intent, 'arg.mode', '');
  const topic = attrFirst(intent, 'target', '');

  if (style === 'ability') {
    const genreClauses = new Set(circuit.byType('lex.cue')
      .filter((cue) => attrFirst(cue, 'value') === 'genre_story')
      .map((cue) => attrFirst(cue, 'clause')));
    const question = circuit.activeByType('turn.question').find((wire) =>
      attrFirst(wire, 'kind') === 'verify_ability' && genreClauses.has(attrFirst(wire, 'clause')));
    const rendered = render(circuit, ctx, 'compose_ability', { topic }, topic ? ['topic_available'] : []);
    addFinding(circuit, wave, 'text.compose', {
      kind: 'compose_ability',
      answer_to: question ? `$${question.id}` : undefined,
      entity: 'assistant',
      attr: 'compose',
      verdict: 'yes',
      topic,
      text: rendered?.text || '',
      source_shard: 'utility:text.compose',
      source_wire: rendered?.patternId ? `discourse:${rendered.patternId}` : 'discourse:compose_ability',
      interest: '6.80',
    });
    return { summary: 'answered the composition ability question', composed: false };
  }

  const pages = Number(attrFirst(intent, 'arg.pages', '0'));
  const words = Number(attrFirst(intent, 'arg.words', '0'));
  const targetWords = words || pages * WORDS_PER_STORY_PAGE;
  const ent = topic ? catalog.lookup(topic) : null;
  const clauses = ent && (mode === 'grounded' || (mode !== 'fiction' && !targetWords)) ? narrativeClauses(catalog, ent) : [];
  if (clauses.length >= 2) {
    const facts = joinClauses(ctx, clauses);
    const shown = ent.displayName || topic;
    const rendered = render(circuit, ctx, 'compose_story', { topic: shown, facts });
    addFinding(circuit, wave, 'text.compose', {
      kind: 'compose_story',
      entity: shown,
      attr: 'compose',
      topic: shown,
      facts,
      text: rendered?.text || facts,
      source_shard: 'utility:text.compose',
      source_wire: rendered?.patternId ? `discourse:${rendered.patternId}` : 'discourse:compose_story',
      interest: '6.40',
    });
    return { summary: `composed ${clauses.length} clauses about ${shown}`, composed: true };
  }

  if (mode !== 'grounded') {
    const cast = attrFirst(intent, 'arg.cast', '');
    const name = attrFirst(intent, 'arg.name', '');
    const actor = cast && name ? `${cast} named ${name}` : cast || name;
    const priorProtagonist = attrFirst(intent, 'arg.protagonist', '');
    const priorArc = attrFirst(intent, 'arg.arc', '');
    const priorOpening = attrFirst(intent, 'arg.opening', '');
    const conditions = [];
    if (attrFirst(intent, 'arg.audience') === 'children') conditions.push('child_audience');
    if (attrFirst(intent, 'arg.trait') === 'kind') conditions.push('kind_character');

    const protagonist = priorProtagonist || actor || render(circuit, ctx, 'story_protagonist')?.text;
    const heroicCast = attrFirst(intent, 'arg.heroic') === 'true';
    const arcConditions = heroicCast ? ['heroic_cast', ...conditions]
      : targetWords > 275 ? ['adventure', ...conditions] : conditions;
    const arc = priorArc ? { text: priorArc }
      : render(circuit, ctx, 'story_arc', {}, arcConditions);
    if (protagonist && arc) {
      const lead = name || (isCastName(cast) ? cast : 'They');
      const slots = { actor: protagonist, lead };
      const opening = priorOpening || render(circuit, ctx, 'story_opening', slots, conditions)?.text;
      const paragraphs = STORY_BEATS.map((moves) => moves.flatMap((move) => {
        const rendered = render(circuit, ctx, move, slots, [arc.text]);
        return rendered ? [{ text: rendered.text, core: CORE_STORY_MOVES.has(move) }] : [];
      }));
      if (opening && paragraphs.flat().filter((beat) => beat.core).length === CORE_STORY_MOVES.size) {
        paragraphs[0].unshift({ text: opening, core: true });
        const frame = ent && (name || startsCapitalized(cast)) ? render(circuit, ctx, 'story_fiction_frame')?.text : '';
        const budget = targetWords ? Math.max(1, targetWords - wordCount(frame)) : 0;
        const sized = sizeStory(paragraphs, budget);
        let text = targetWords >= 150 ? sized.join('\n\n') : sized.join(' ');
        if (budget && wordCount(text) > budget) {
          const synopsis = render(circuit, ctx, 'story_synopsis', slots, [arc.text])?.text;
          for (const shorter of [`${opening} ${synopsis}`, synopsis]) {
            if (synopsis && Math.abs(wordCount(shorter) - budget) < Math.abs(wordCount(text) - budget)) text = shorter;
          }
        }
        addFinding(circuit, wave, 'text.compose', {
          kind: 'narrative_result',
          entity: topic,
          topic,
          text: frame ? `${frame}\n\n${text}` : text,
          arc: arc.text,
          opening,
          protagonist,
          source_shard: 'utility:text.compose',
          source_wire: `discourse:${arc.patternId || 'story_arc'}`,
          interest: '6.40',
        });
        return { summary: 'composed a fictional narrative', composed: true };
      }
    }
  }

  const rendered = render(circuit, ctx, 'compose_thin', { topic: topic || '' });
  addFinding(circuit, wave, 'text.compose', {
    kind: 'compose_thin',
    entity: topic || 'assistant',
    attr: 'compose',
    topic: topic || '',
    text: rendered?.text || '',
    source_shard: 'utility:text.compose',
    source_wire: rendered?.patternId ? `discourse:${rendered.patternId}` : 'discourse:compose_thin',
    interest: '5.90',
  });
  return { summary: 'composition could not produce a supported narrative', composed: false };
}

/**
 * `knowledge.introspect` — enumerate what the catalog actually holds.
 *
 * The domains are the catalog's own scan (`heldDomains`): the `domain=` a culture item declares and
 * the world a shard belongs to, counted from the entities on file. Nothing here lists domains, so
 * dropping a new knowledge world or domain folder changes the answer with no code change.
 */
export function opKnowledgeIntrospect({ circuit, ctx, wave }) {
  const { catalog } = ctx;
  const held = catalog.heldDomains();
  const count = String(held.length);
  const domains = held.map((d) => d.domain).join(', ');
  const rendered = render(circuit, ctx, 'introspect_topics', { count, domains });
  addFinding(circuit, wave, 'knowledge.introspect', {
    kind: 'introspect_topics',
    entity: 'assistant',
    attr: 'introspect',
    count,
    domains,
    text: rendered?.text || '',
    source_shard: 'utility:knowledge.introspect',
    source_wire: rendered?.patternId ? `discourse:${rendered.patternId}` : 'discourse:introspect_topics',
    interest: '7.10',
  });
  return { summary: `enumerated ${count} held domains`, domains: held.map((d) => d.domain) };
}

/**
 * `compare.explain` — a comparison request.
 *
 * When the turn names two entities the catalog knows, the comparison is the existing solver's job
 * (it compares the attributes both carry), so this op simply dispatches it. Everything else — one
 * topic, or two the catalog cannot set against each other — gets the honest capability line. What
 * it must never do is invent an attribute the comparison was not about.
 */
export function opCompareExplain({ circuit, ctx, wave, stepWire = null }) {
  const { catalog, session = {} } = ctx;
  // The comparison verb lives in the finding's `attr` (the solver names the comparison there), so
  // this is a prefix test on data the circuit already carries — no vocabulary of its own.
  const alreadyCompared = circuit.byType('solve.finding')
    .some((f) => String(attrFirst(f, 'attr', '')).startsWith(COMPARE_ATTR_PREFIX));
  if (alreadyCompared) return { summary: 'comparison already answered', compared: false };

  const known = circuit.byType('turn.entity')
    .filter((e) => attrFirst(e, 'known') === 'true')
    .map((e) => attrFirst(e, 'name', ''))
    .filter(Boolean);
  if (known.length >= 2 && ctx.rewriters?.['solve.compare']) {
    ctx.rewriters['solve.compare']({ circuit, args: {}, ctx, wave });
    return { summary: `compared ${known[0]} and ${known[1]}`, compared: true };
  }

  const intent = capabilityIntent(circuit, stepWire);
  const topic = attrFirst(intent, 'target', '') || known[0] || session.focus?.[0] || '';
  const rendered = render(circuit, ctx, 'compare_thin', { topic });
  addFinding(circuit, wave, 'compare.explain', {
    kind: 'compare_thin',
    entity: topic || 'assistant',
    attr: 'compare',
    topic,
    text: rendered?.text || '',
    source_shard: 'utility:compare.explain',
    source_wire: rendered?.patternId ? `discourse:${rendered.patternId}` : 'discourse:compare_thin',
    interest: '5.80',
  });
  return { summary: `no grounded comparison for ${topic || 'the turn'}`, compared: false };
}

/**
 * `session.set_topic` — an explicit topic switch ("switch to X", "let's talk about X").
 *
 * A known target becomes the session focus and is acknowledged; an unknown one is answered
 * honestly, naming the nearest topic the catalog does hold when one is close enough to be useful.
 * The turn is always answered: an unrecognized command is exactly the dodge this op removes.
 */
export function opSessionSetTopic({ circuit, ctx, wave, stepWire = null }) {
  const { catalog, session = {} } = ctx;
  const intent = capabilityIntent(circuit, stepWire);
  const surfaces = namedSurfaces(circuit);
  // The switch names its topic as ONE phrase ("switch to superbot"), so a multi-word name is tried
  // as a phrase first. Only a turn that names a single entity ("switch to Nero") falls back to that
  // entity — anything else is a topic the catalog does not have, and saying so is the honest answer.
  const requested = attrFirst(intent, 'target', '')
    || (surfaces.length > 1 ? surfaces.join(' ') : surfaces[0] || '');
  const ent = requested ? catalog.lookup(requested) : null;

  if (ent) {
    session.focus = [ent.displayName, ...(session.focus || []).filter((f) => f !== ent.displayName)].slice(0, 6);
    const rendered = render(circuit, ctx, 'topic_switch', { topic: ent.displayName });
    addFinding(circuit, wave, 'session.set_topic', {
      kind: 'topic_switch',
      entity: ent.displayName,
      attr: 'switch',
      topic: ent.displayName,
      text: rendered?.text || '',
      source_shard: 'utility:session.set_topic',
      source_wire: rendered?.patternId ? `discourse:${rendered.patternId}` : 'discourse:topic_switch',
      interest: '6.60',
    });
    return { summary: `switched the session topic to ${ent.displayName}`, switched: true };
  }

  const nearest = requested ? catalog.nearestNames(requested, 1)[0] || '' : '';
  const rendered = render(circuit, ctx, 'topic_switch_unknown', { topic: requested, nearest }, nearest ? ['nearest'] : []);
  addFinding(circuit, wave, 'session.set_topic', {
    kind: 'topic_switch_unknown',
    entity: requested || 'assistant',
    attr: 'switch',
    topic: requested,
    nearest,
    text: rendered?.text || '',
    source_shard: 'utility:session.set_topic',
    source_wire: rendered?.patternId ? `discourse:${rendered.patternId}` : 'discourse:topic_switch_unknown',
    interest: '5.70',
  });
  return { summary: `no topic named ${requested || '(none)'}`, switched: false };
}

function addRequestFinding(circuit, wave, op, attrs) {
  return addFinding(circuit, wave, op, {
    kind: 'request_answer',
    source_shard: `utility:${op}`,
    source_op: op,
    interest: '7.10',
    ...attrs,
  });
}

function answerFromPattern(circuit, ctx, wave, op, move, slots = {}, kind = undefined) {
  const rendered = render(circuit, ctx, move, slots);
  if (rendered) {
    addRequestFinding(circuit, wave, op, {
      entity: 'assistant',
      attr: move,
      text: rendered.text,
      source_wire: `discourse:${rendered.patternId}`,
      ...(kind && { kind }),
    });
  }
  return { summary: move };
}

export function opSessionCapabilities({ circuit, ctx, wave }) {
  const labels = (ctx.opCapabilities || loadOpCapabilities()).ops
    .filter((op) => op.userLabel && typeof ctx.rewriters?.[op.name] === 'function')
    .map((op) => op.userLabel);
  const capabilities = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' })
    .format([...new Set(labels)]);
  return answerFromPattern(circuit, ctx, wave, 'session.capabilities',
    capabilities ? 'available_capabilities' : 'available_capabilities_empty', { capabilities });
}

export function opKnowledgeRandomFact({ circuit, ctx, wave }) {
  const { catalog, rng, session = {} } = ctx;
  // Lead facts introduce their subject, so the sampled sentence can stand on its own.
  const key = 'lead_fact';
  const facts = catalog.queryEntities((entity) => entity.types.has('k.culture.item'))
    .flatMap((entity) => (entity.attrs.get(key) || [])
      .filter((entry) => entry.shard && entry.wireId && isStandaloneFact(entry.val))
      .map((entry) => ({ entity, entry })));
  if (!facts.length) {
    return answerFromPattern(circuit, ctx, wave, 'knowledge.random_fact', 'random_fact_empty');
  }
  const said = new Set((session.said || []).map((fact) => `${fact.entity}|${fact.key}|${fact.val}`));
  const fresh = facts.filter(({ entity, entry }) => !said.has(`${entity.displayName}|${key}|${entry.val}`));
  const pool = fresh.length ? fresh : facts;
  const { entity, entry } = pool[rng.int(pool.length)];
  addRequestFinding(circuit, wave, 'knowledge.random_fact', {
    entity: entity.displayName,
    attr: key,
    val: entry.val,
    text: formatAttrFactText(entity, key, entry.val, catalog, [entry]).replace(/\s+/g, ' '),
    source_shard: entry.shard,
    source_wire: entry.wireId,
  });
  return { summary: `sampled ${entry.wireId}` };
}

function recallableTask(lastTurn, earlierTurn) {
  const narrative = lastTurn?.narrative;
  if (!narrative) {
    if (lastTurn?.task?.kind !== 'summarize') return null;
    return {
      description: 'describe_summary_task',
      text: lastTurn.task.delivered ? lastTurn.lastArtifact?.text : '',
      artifact: 'summary_result',
    };
  }

  const pages = Number(narrative.pages);
  const words = Number(narrative.words);
  let size = '';
  if (pages > 0) size = `${pages === 1 ? 'one' : pages}-page `;
  else if (narrative.style === 'revision' && words > earlierTurn?.narrative?.wordCount) size = 'longer ';
  else if (words > 0) size = `${words}-word `;
  const subject = narrative.name || narrative.topic || narrative.cast;
  return {
    description: 'describe_narrative_task',
    slots: { size, subject: subject ? ` about ${subject}` : '' },
    text: ['narrative_result', 'compose_story'].includes(narrative.outcome) ? narrative.deliveredText || lastTurn.replyText : '',
    artifact: 'narrative_result',
    gap: narrative.outcome === 'compose_thin' ? 'reiterate_task_evidence_gap' : '',
  };
}

export function opSessionRecallRequest({ circuit, ctx, wave, stepWire = null }) {
  const history = ctx.session?.history || [];
  const lastTurn = history.at(-1);
  const previous = lastTurn?.userText;
  const narrative = lastTurn?.narrative;
  const subject = narrative?.name || narrative?.topic || narrative?.cast;
  const repair = attrFirst(capabilityIntent(circuit, stepWire), 'arg.repair', '');
  const task = repair && recallableTask(lastTurn, history.at(-2));
  if (task) {
    const action = render(circuit, ctx, task.description, task.slots)?.text;
    const repeat = repair === 'reiterate' && task.text;
    const move = repair === 'understanding' ? 'understand_prior_task'
      : repair === 'clarify' ? 'clarify_prior_task'
        : repeat ? 'reiterate_prior_task' : task.gap || 'reiterate_task_missed';
    return answerFromPattern(circuit, ctx, wave, 'session.recall_request', move,
      { action, artifact: task.text }, repeat ? task.artifact : undefined);
  }
  const move = !previous ? 'recall_request_empty' : subject ? 'recall_narrative_request' : 'recall_request';
  return answerFromPattern(circuit, ctx, wave, 'session.recall_request', move, { previous, subject });
}
