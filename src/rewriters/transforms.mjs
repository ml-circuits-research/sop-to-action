import { attrFirst } from '../core/sop.mjs';
import { lowerLeadUnlessProper } from '../realize/realizer.mjs';

/**
 * Symbolic summarization (compression), logical micro-composition (expansion),
 * and discourse circuit assembly over Blackboard findings + session memory.
 */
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

export function opTransformCompose({ circuit, ctx, wave }) {
  const { session } = ctx;
  const history = session.history || [];
  const topics = [...new Set(history.flatMap((h) => h.entities || []))];
  // Exclude prior meta-summaries so composition weaves crisp ground facts cleanly
  const facts = history
    .flatMap((h) => h.facts || [])
    .filter((f) => f.sourceShard !== 'session.history' && f.attr !== 'size_about');
  const added = [];

  // Build a structured multi-part logical composition from discussed entities + long-term memory
  const nocturnal = topics.filter((t) => ['owl', 'firefly', 'star', 'comet', 'Moon'].includes(t));
  const musicTopics = topics.filter((t) => ['A minor', 'C major', 'guitar'].includes(t));

  let thesis = 'Even seemingly separate topics often share underlying patterns';
  let bridge = '';
  let synthesis = '';

  if (nocturnal.length >= 2) {
    const cleanText = (s) => lowerLeadUnlessProper(s, ctx.catalog);
    const f1 = facts.find((f) => f.entity === 'firefly') || facts.find((f) => f.entity === topics[0]) || facts[0];
    const f2 = facts.find((f) => f.entity !== f1?.entity) || facts[1];
    thesis = `Looking across ${topics.slice(0, 4).join(', ')}, a clear pattern emerges around how things adapt to darkness and signal across space`;
    if (f1 && f2) {
      bridge = `On one hand, ${cleanText(f1.text)}; on the other, ${cleanText(f2.text)}`;
    }
    if (musicTopics.length || (session.memory?.likes || []).length) {
      const m = musicTopics[0] || session.memory.likes[0];
      synthesis = `Together with ${m}, they show how nature and human curiosity both rely on subtle signals — light, sound, and pattern — to make sense of the dark`;
    } else {
      synthesis = `Put together, each one solves the same challenge differently: finding structure where visibility is low`;
    }
  } else if (topics.length >= 2 && facts.length >= 2) {
    const cleanText = (s) => lowerLeadUnlessProper(s, ctx.catalog);
    const f1 = facts.find((f) => f.entity === topics[0]) || facts[0];
    const f2 = facts.find((f) => f.entity && f.entity !== f1?.entity) || facts[1];
    thesis = `Tracing the thread across ${topics.slice(0, 4).join(', ')}, each builds a different way of ordering ideas and testing the world`;
    if (f1 && f2) {
      bridge = `From one side, ${cleanText(f1.text)}; from the other, ${cleanText(f2.text)}`;
    }
    synthesis = `Taken together, they link disciplined observation with broader human questions of meaning and method`;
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

export function opDiscourseComposeAndRealize({ circuit, ctx, wave }) {
  const { realizer, session, rng } = ctx;
  const findings = circuit.byType('solve.finding');
  const q = circuit.byType('turn.question')[0];
  const qKind = attrFirst(q, 'kind', 'open_remark');
  const clauses = circuit.byType('syntax.clause');
  const hasGreet = clauses.some((c) => attrFirst(c, 'discourse', '').toLowerCase() === 'hi') || qKind === 'greet';

  const moves = [];
  const remembered = findings.filter((f) => attrFirst(f, 'kind') === 'remembered');
  const unknowns = findings.filter((f) => attrFirst(f, 'kind') === 'unknown_entity');
  const missing = findings.filter((f) => attrFirst(f, 'kind') === 'missing_attribute');
  const primary = findings.filter((f) =>
    ['class_exception', 'deduced_yes', 'explanation', 'constraint_match', 'direct_fact',
      'comparison_shared', 'comparison_contrast', 'hypothetical_result', 'hypothetical_projection',
      'summary', 'composition', 'open_insight', 'known_anchor'].includes(attrFirst(f, 'kind')),
  );
  const serendipity = findings.filter((f) => attrFirst(f, 'kind') === 'serendipity');
  const bridges = findings.filter((f) => attrFirst(f, 'kind') === 'memory_bridge');
  const localBridges = findings.filter((f) => attrFirst(f, 'kind') === 'bridge_fact');

  if (hasGreet && !remembered.length) {
    moves.push({ move: 'greet', refIds: [] });
  }
  if (remembered.length) {
    moves.push({ move: 'ack_remember', refIds: remembered.map((w) => w.id) });
  }
  if (unknowns.length) {
    moves.push({ move: 'honest_unknown', refIds: unknowns.map((w) => w.id) });
  }
  if (missing.length) {
    moves.push({ move: 'partial_missing', refIds: missing.map((w) => w.id) });
  }
  if (primary.length) {
    moves.push({ move: 'answer_primary', refIds: primary.map((w) => w.id) });
  }
  if (localBridges.length && !primary.some((p) => attrFirst(p, 'text') === attrFirst(localBridges[0], 'text'))) {
    moves.push({ move: 'answer_bridge', refIds: [localBridges[0].id] });
  }
  if (serendipity.length) {
    const bridgeEntities = new Set(bridges.map((b) => attrFirst(b, 'entity', '').toLowerCase()));
    const filteredSer = serendipity.filter((s) => !bridgeEntities.has(attrFirst(s, 'entity', '').toLowerCase()));
    const chosenSer = filteredSer.length ? filteredSer : serendipity;
    const capSer = primary.length || unknowns.length ? 1 : (bridges.length ? 1 : 2);
    moves.push({ move: 'serendipity_hook', refIds: chosenSer.slice(0, capSer).map((w) => w.id) });
  }
  if (bridges.length) {
    moves.push({ move: 'memory_bridge', refIds: [bridges[0].id] });
  }

  // Add a conversational follow-up on open chat or curiosity moments (not on summaries/compositions)
  const focusTopic = session.focus?.[0];
  if (focusTopic && !['summarize', 'compose', 'verify_ability'].includes(qKind) && !unknowns.length && (qKind === 'open_remark' || qKind === 'greet' || rng.next() < 0.45)) {
    moves.push({ move: 'followup', topic: focusTopic, refIds: [] });
  }

  const moveWires = moves.map((m, idx) =>
    circuit.makeWire(circuit.nextId('dm'), 'discourse.move', {
      order: String(idx + 1),
      move: m.move,
      topic: m.topic || undefined,
      finding: m.refIds.map((id) => `$${id}`),
    }, { order: 'atom', move: 'atom', topic: 'atom', finding: 'ref' }),
  );

  circuit.applyPatch({ add: moveWires }, { viaOp: 'discourse.compose_and_realize', wave });

  const replyText = realizer.realize({ circuit, moveWires, session, rng, catalog: ctx.catalog });
  const replyWire = circuit.makeWire('reply1', 'chat.reply', { text: replyText }, { text: 'string' });
  circuit.addWire(replyWire, { viaOp: 'discourse.compose_and_realize', wave });

  // Mark plan ready
  const goal = circuit.byType('plan.goal')[0];
  if (goal) circuit.rewriteWire(goal.id, { status: ['ready'] }, { replace: false, wave });

  // Record delivered facts in session.said and session.history
  session.said = session.said || [];
  session.history = session.history || [];
  const usedIds = new Set(moves.flatMap((m) => m.refIds));
  const deliveredFacts = [];
  for (const f of findings) {
    if (!usedIds.has(f.id)) continue;
    const ent = attrFirst(f, 'entity', '');
    const attr = attrFirst(f, 'attr', '');
    const val = attrFirst(f, 'val', '');
    const text = attrFirst(f, 'text', '');
    if (ent && attr && val) session.said.push({ entity: ent, key: attr, val });
    if (text && !['remembered', 'unknown_entity', 'missing_attribute', 'summary', 'composition'].includes(attrFirst(f, 'kind'))) {
      deliveredFacts.push({ entity: ent, attr, text, sourceShard: attrFirst(f, 'source_shard', '') });
    }
  }
  session.history.push({
    userText: ctx.text,
    replyText,
    entities: [...new Set(circuit.byType('turn.entity').filter((e) => attrFirst(e, 'known') === 'true').map((e) => attrFirst(e, 'name')))],
    facts: deliveredFacts,
  });

  return { summary: `realized ${moves.length} discourse moves` };
}
