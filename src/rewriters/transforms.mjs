import { attrFirst, attrValues } from '../core/sop.mjs';
import { splitSentencesClean } from '../nlu/reader.mjs';
import { lowerLeadUnlessProper } from '../realize/realizer.mjs';

/**
 * Symbolic summarization (compression), logical micro-composition (expansion),
 * and the common chat tool (opChatReply) over Blackboard findings + session memory.
 */

/**
 * Finding kinds consumed by their own dedicated discourse move. Everything else with a
 * non-empty text is a primary answer fact — no closed whitelist of "answerable" kinds.
 */
const ROLE_KINDS = new Set(['remembered', 'unknown_entity', 'missing_attribute', 'serendipity', 'memory_bridge', 'bridge_fact']);

/** Meta question kinds that must not end with a conversational follow-up. */
const META_QUESTION_KINDS = new Set(['summarize', 'compose', 'what_if']);

function prefValues(prefs, key) {
  return prefs?.getAll ? prefs.getAll(key) : [];
}

function prefNumber(prefs, key, fallback) {
  const v = prefs?.getNumber ? prefs.getNumber(key, fallback) : fallback;
  return Number.isFinite(v) ? v : fallback;
}

function prefBool(prefs, key, fallback) {
  return prefs?.getBool ? prefs.getBool(key, fallback) : fallback;
}

function prefString(prefs, key, fallback) {
  return prefs?.get ? (prefs.get(key, fallback) ?? fallback) : fallback;
}

/**
 * The one generic preference path every strategy gets for free: the agent.pref wires loaded by
 * PreferenceStore decide reply length, hook policy, tone and follow-up behaviour.
 */
export function resolveReplyStyle(prefs) {
  return {
    maxSentences: prefNumber(prefs, 'max_sentences', 4),
    avoidDryLists: prefBool(prefs, 'avoid_dry_lists', false),
    preferContrasts: prefBool(prefs, 'prefer_contrasts', true),
    preferMemoryBridges: prefBool(prefs, 'prefer_memory_bridges', true),
    followups: prefBool(prefs, 'pref.followups', true),
    tone: prefString(prefs, 'tone', null),
    noiseKinds: new Set(prefValues(prefs, 'pref.noise_kinds')),
  };
}

function findingText(f) {
  return String(attrFirst(f, 'text', '')).trim();
}

/**
 * Plan discourse moves from the active findings on the circuit.
 * Pure: reads wires + session focus, returns move descriptors, writes nothing.
 */
export function planDiscourseMoves({ circuit, session = {}, style, finalAnswer = false }) {
  const findings = circuit.activeByType('solve.finding');
  const question = circuit.byType('turn.question')[0];
  const qKind = attrFirst(question, 'kind', 'open_remark');
  const withText = (kinds) => findings.filter((f) => kinds.includes(attrFirst(f, 'kind')) && findingText(f));

  const remembered = withText(['remembered']);
  const unknowns = withText(['unknown_entity']);
  const missing = withText(['missing_attribute']);
  const serendipity = withText(['serendipity']);
  const bridges = withText(['memory_bridge']);
  const localBridges = withText(['bridge_fact']);
  const primary = findings.filter((f) => {
    const kind = attrFirst(f, 'kind', '');
    return Boolean(kind) && !ROLE_KINDS.has(kind) && !style.noiseKinds.has(kind) && Boolean(findingText(f));
  });

  // Greeting is read off the wires (an intent cue or the question kind), never off raw English.
  const hasGreet = qKind === 'greet'
    || circuit.byType('lex.cue').some((w) => attrFirst(w, 'kind') === 'intent' && attrFirst(w, 'value') === 'greet');

  if (finalAnswer) {
    if (primary.length) return [{ move: 'answer_primary', refIds: [primary[0].id] }];
    if (unknowns.length) return [{ move: 'honest_unknown', refIds: [unknowns[0].id] }];
    if (missing.length) return [{ move: 'partial_missing', refIds: [missing[0].id] }];
    return [{ move: 'final_unknown', refIds: [] }];
  }

  const moves = [];
  if (hasGreet && !remembered.length) moves.push({ move: 'greet', refIds: [] });
  if (remembered.length) moves.push({ move: 'ack_remember', refIds: remembered.map((f) => f.id) });
  if (unknowns.length) moves.push({ move: 'honest_unknown', refIds: unknowns.map((f) => f.id) });
  if (missing.length) moves.push({ move: 'partial_missing', refIds: missing.map((f) => f.id) });

  // prefer_contrasts keeps every answer fact (contrasts included); without it the reply
  // states the single direct answer and stops.
  const chosenPrimary = style.preferContrasts ? primary : primary.slice(0, 1);
  if (chosenPrimary.length) moves.push({ move: 'answer_primary', refIds: chosenPrimary.map((f) => f.id) });

  if (style.preferContrasts && localBridges.length
    && !chosenPrimary.some((p) => findingText(p) === findingText(localBridges[0]))) {
    moves.push({ move: 'answer_bridge', refIds: [localBridges[0].id] });
  }

  // Hooks: at most one next to a real answer, two for a purely social turn. avoid_dry_lists drops
  // hooks that only re-state an attribute the answer already covered.
  if (serendipity.length) {
    const answeredAttrs = new Set(chosenPrimary.map((f) => attrFirst(f, 'attr', '')).filter(Boolean));
    const bridgeEntities = new Set(bridges.map((b) => String(attrFirst(b, 'entity', '')).toLowerCase()));
    let pool = serendipity.filter((s) => !bridgeEntities.has(String(attrFirst(s, 'entity', '')).toLowerCase()));
    if (!pool.length) pool = serendipity;
    if (style.avoidDryLists) pool = pool.filter((s) => !answeredAttrs.has(attrFirst(s, 'attr', '')));
    const cap = (chosenPrimary.length || unknowns.length || missing.length) ? 1 : (bridges.length ? 1 : 2);
    const chosen = pool.slice(0, cap);
    if (chosen.length) moves.push({ move: 'serendipity_hook', refIds: chosen.map((f) => f.id) });
  }
  if (style.preferMemoryBridges && bridges.length) {
    moves.push({ move: 'memory_bridge', refIds: [bridges[0].id] });
  }

  // A follow-up is asked only where the intent warrants it: never after a factual answer,
  // never on meta turns, and only when the preference allows it.
  const focusTopic = session.focus?.[0];
  if (style.followups && focusTopic && !META_QUESTION_KINDS.has(qKind) && !chosenPrimary.length && !unknowns.length) {
    moves.push({ move: 'followup', topic: focusTopic, refIds: [] });
  }
  return moves;
}

export function opTransformSummarize({ circuit, ctx, wave }) {
  const { session } = ctx;
  const history = session.history || [];
  const topics = [...new Set(history.flatMap((h) => h.entities || []))];
  const keyFacts = history.flatMap((h) => h.facts || []).slice(-6);
  const likes = session.memory?.likes || [];

  const added = [];
  const summaryParts = [];
  if (topics.length) summaryParts.push(`we explored ${topics.join(', ')}`);
  if (likes.length) summaryParts.push(`noted your interest in ${likes.join(', ')}`);
  if (keyFacts.length) {
    const compact = keyFacts.slice(0, 3).map((f) => (f.text.endsWith('.') ? f.text.slice(0, -1) : f.text));
    summaryParts.push(`key takeaways so far: ${compact.join('; ')}`);
  }

  const defaultMsg = session.userName
    ? `so far we've just been getting acquainted, ${session.userName} (${history.length} turn${history.length === 1 ? '' : 's'}) — ask about any topic, math, or logic puzzle to explore`
    : `so far we've just been getting acquainted (${history.length} turn${history.length === 1 ? '' : 's'}) — pick a topic, calculation, or logic puzzle and we'll dive in`;

  added.push(circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
    kind: 'summary',
    entity: topics[0] || 'conversation',
    text: summaryParts.join(' — ') || defaultMsg,
    source_shard: 'session.history',
    interest: '4.50',
  }, { kind: 'atom', entity: 'atom', text: 'string', source_shard: 'string', interest: 'atom' }));

  circuit.applyPatch({ add: added }, { viaOp: 'transform.summarize', wave });
  return { summary: `compressed ${history.length} turns across ${topics.length} topics` };
}

/** Generic logical micro-composition over whatever facts the circuit/history holds (no topic lists). */
export function opTransformCompose({ circuit, ctx, wave }) {
  const { session } = ctx;
  const history = session.history || [];
  // Exclude prior meta-summaries so composition weaves crisp ground facts cleanly
  const facts = history
    .flatMap((h) => h.facts || [])
    .filter((f) => f.sourceShard !== 'session.history' && f.attr !== 'size_about' && f.text);
  const factEntities = [...new Set(facts.map((f) => f.entity).filter(Boolean))];
  const topics = factEntities.length ? factEntities : [...new Set(history.flatMap((h) => h.entities || []))];
  const clean = (s) => lowerLeadUnlessProper(s, ctx.catalog);

  const added = [];
  let thesis = 'Even seemingly separate topics tend to share an underlying pattern';
  let bridge = '';
  let synthesis = '';

  if (topics.length >= 2 && facts.length >= 2) {
    const f1 = facts.find((f) => f.entity === topics[0]) || facts[0];
    const f2 = facts.find((f) => f.entity && f.entity !== f1?.entity) || facts[1];
    thesis = `Tracing the thread across ${topics.slice(0, 4).join(', ')}, the shared pattern is that each one rests on a small mechanism that does the visible work`;
    if (f1 && f2) bridge = `From one side, ${clean(f1.text)}; from the other, ${clean(f2.text)}`;
    synthesis = 'Taken together, they place observation and explanation on the same footing: describe the mechanism, then trust the detail it predicts';
  } else if (facts.length) {
    const f1 = facts[0];
    thesis = `Pulling the thread on ${topics[0] || f1.entity || 'the topic at hand'}: ${clean(f1.text)}`;
    if (facts.length > 1) bridge = `Alongside that, ${clean(facts[1].text)}`;
    synthesis = 'Put together, the details line up behind a single mechanism rather than a list of unrelated facts';
  }

  const composedText = [thesis, bridge, synthesis].filter(Boolean).join('. ');
  added.push(circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
    kind: 'composition',
    entity: topics[0] || 'reflection',
    text: composedText,
    source_shard: 'session.memory+history',
    interest: '5.50',
  }, { kind: 'atom', entity: 'atom', text: 'string', source_shard: 'string', interest: 'atom' }));

  circuit.applyPatch({ add: added }, { viaOp: 'transform.compose', wave });
  return { summary: `composed structured reflection over ${topics.length} entities` };
}

/**
 * The ONE common chat tool every strategy terminates with.
 *
 * Pure with respect to the session: it plans (or reuses) discourse.move wires, realizes them
 * through the discourse.pattern data + agent.pref preferences, and writes the `reply1` wire plus
 * its provenance (`pattern=` per move, `moves=` on the reply). Turn-level session state is owned
 * by the host through `commitTurnToSession`.
 */
export function opChatReply({ circuit, ctx, wave }) {
  const { realizer, session, rng } = ctx;
  const prefs = ctx.prefs || ctx.catalog?.prefs || null;
  const style = resolveReplyStyle(prefs);

  // Final-answer discipline arrives as data: a lex.cue bound from worlds/lexical-cues.sop.
  const finalAnswer = circuit.byType('lex.cue')
    .some((w) => attrFirst(w, 'kind') === 'intent' && attrFirst(w, 'value') === 'final_answer');

  // Input mode A: the circuit already carries discourse moves — realize exactly those.
  const existingMoves = circuit.activeByType('discourse.move');
  let moveWires = existingMoves;
  let planned = false;

  if (!moveWires.length) {
    // Input mode B: plan the moves from the active findings + preferences.
    const moves = planDiscourseMoves({ circuit, session, style, finalAnswer });
    moveWires = moves.map((m, idx) => circuit.makeWire(circuit.nextId('dm'), 'discourse.move', {
      order: String(idx + 1),
      move: m.move,
      topic: m.topic || undefined,
      finding: m.refIds.map((id) => `$${id}`),
    }, { order: 'atom', move: 'atom', topic: 'atom', finding: 'ref' }));
    circuit.applyPatch({ add: moveWires }, { viaOp: 'chat.reply', wave });
    planned = true;
  }

  const realized = realizer.realize({
    circuit,
    moveWires,
    session,
    rng,
    catalog: ctx.catalog,
    prefs: style,
    discipline: finalAnswer ? 'final' : 'normal',
    maxSentences: finalAnswer ? 2 : style.maxSentences,
  });

  if (planned) {
    for (const use of realized.uses) {
      circuit.rewriteWire(use.move, { pattern: [use.pattern] }, { replace: false, wave });
    }
  }

  const replyWire = circuit.makeWire('reply1', 'chat.reply', {
    text: realized.text,
    moves: moveWires.map((w) => `$${w.id}`),
  }, { text: 'string', moves: 'ref' });
  circuit.addWire(replyWire, { viaOp: 'chat.reply', wave });

  const goal = circuit.byType('plan.goal')[0];
  if (goal) circuit.rewriteWire(goal.id, { status: ['ready'] }, { replace: false, wave });

  return { summary: `realized ${moveWires.length} discourse moves` };
}

/**
 * Host-owned turn commit: the one place that writes turn-level session state.
 * Reads the winning circuit's `reply1` wire plus its active `discourse.move` wires, and is
 * idempotent — re-committing the same turn replaces/merges that turn's entries instead of
 * appending them a second time (strategies that already committed keep their richer facts).
 */
export function commitTurnToSession(session, circuit, { text = '', replyText = null } = {}) {
  if (!session || !circuit) return null;
  const replyWire = circuit.get('reply1');
  const reply = replyText !== null && replyText !== undefined
    ? String(replyText)
    : (replyWire ? attrFirst(replyWire, 'text', '') : '');

  session.said = session.said || [];
  session.deliveredSentences = session.deliveredSentences || [];
  session.usedOpeners = session.usedOpeners || [];
  session.history = session.history || [];

  // Anti-repeat: replace this turn's delivered sentences rather than appending blindly.
  const turnSentences = splitSentencesClean(reply).map((s) => {
    const t = s.trim();
    return (t.endsWith('.') ? t.slice(0, -1) : t).toLowerCase().trim();
  });
  session.deliveredSentences = session.deliveredSentences.filter((s) => !turnSentences.includes(s));
  for (const s of turnSentences) {
    if (s.length >= 6 && !session.deliveredSentences.includes(s)) session.deliveredSentences.push(s);
  }
  if (session.deliveredSentences.length > 200) session.deliveredSentences = session.deliveredSentences.slice(-200);

  // Delivered facts come from the materials the moves actually referenced.
  const moveWires = circuit.activeByType('discourse.move');
  const referenced = new Set(moveWires.flatMap((m) => attrValues(m, 'finding')));
  const saidKeys = new Set(session.said.map((s) => `${s.entity}|${s.key}|${s.val}`));
  const deliveredFacts = [];
  for (const f of circuit.byType('solve.finding')) {
    if (!referenced.has(f.id)) continue;
    const entity = attrFirst(f, 'entity', '');
    const attr = attrFirst(f, 'attr', '');
    const val = attrFirst(f, 'val', '');
    const fText = attrFirst(f, 'text', '');
    const kind = attrFirst(f, 'kind', '');
    if (entity && attr && val) {
      const key = `${entity}|${attr}|${val}`;
      if (!saidKeys.has(key)) {
        saidKeys.add(key);
        session.said.push({ entity, key: attr, val });
      }
    }
    if (fText && !['remembered', 'unknown_entity', 'missing_attribute', 'summary', 'composition'].includes(kind)) {
      deliveredFacts.push({ entity, attr, text: fText, sourceShard: attrFirst(f, 'source_shard', '') });
    }
  }

  const entities = [...new Set(circuit.byType('turn.entity')
    .filter((e) => attrFirst(e, 'known') === 'true')
    .map((e) => attrFirst(e, 'name')))];

  const last = session.history[session.history.length - 1];
  if (last && last.userText === text) {
    // This turn is already recorded (a strategy committed it) — merge instead of double-appending.
    if (reply) last.replyText = reply;
    const facts = last.facts || [];
    const seen = new Set(facts.map((f) => `${f.entity}|${f.attr}|${f.text}`));
    for (const f of deliveredFacts) {
      if (seen.has(`${f.entity}|${f.attr}|${f.text}`)) continue;
      seen.add(`${f.entity}|${f.attr}|${f.text}`);
      facts.push(f);
    }
    last.facts = facts;
    last.entities = [...new Set([...(last.entities || []), ...entities])];
    return last;
  }

  const entry = { userText: text, replyText: reply, entities, facts: deliveredFacts };
  session.history.push(entry);
  return entry;
}
