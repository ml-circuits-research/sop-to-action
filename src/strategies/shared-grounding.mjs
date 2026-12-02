import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';
import { readFileSync } from 'node:fs';
import {
  emitPolicyFinding,
  constraintApplies,
  lastGroundedFact,
  loadDiscourseConstraints,
  policyMoveEmitted,
  recentPatternIds,
  renderPolicyMove,
  turnIntents,
} from '../rewriters/transforms.mjs';
import { intentTargetScope } from '../features/extract.mjs';
import { lowerLeadUnlessProper } from '../realize/realizer.mjs';
import { lemmatizeNoun } from '../knowledge/lemmatize.mjs';
import { ensureWorkingSet } from '../knowledge/semantic-prefetch.mjs';
import {
  opInterpretEmitClaims,
  opInterpretEmitQuestion,
  opInterpretMarkAssimilated,
  opInterpretResolveClauses,
  opLexBind,
} from '../rewriters/assimilate.mjs';
import { opIntentDispatch, opInterpretIntent } from '../rewriters/intent.mjs';
import {
  opMemoryConsolidate,
  opMemoryRecallContext,
  opQuerySolve,
  opSolveAbduce,
  opSolveCompare,
  opSolveDeduce,
  opSolveHonestUnknown,
  opSolveHypothetical,
} from '../rewriters/solvers.mjs';
import { opTransformCompose, opTransformSummarize } from '../rewriters/transforms.mjs';
import { extractQueryKeywords, opUtilitySolve } from '../rewriters/utility-solvers.mjs';

/**
 * The BIND phase of a turn: syntax/cues -> `lex.cue` + `turn.entity`, plus the session's remembered
 * context. It runs ONCE per turn on the shared circuit (the host calls it before planning — see
 * src/index.mjs planTurnShared), and it is idempotent because every later caller — this module's
 * `groundCircuit` or the decision table's `g_bind` group — has to see the SAME bound circuit rather
 * than a second copy of its cues.
 */
export function bindCircuit(circuit, ctx, wave = 1) {
  const meta = circuit.byType('turn.meta')[0];
  if (meta && attrFirst(meta, 'bound') === 'true') return circuit;
  opLexBind({ circuit, args: {}, ctx, wave });
  opMemoryRecallContext({ circuit, args: {}, ctx, wave });
  return circuit;
}

/**
 * The goal the goal layer opened for this turn: a `plan.goal` carrying `kind`, emitted by
 * `goal.synthesize` from knowledge/rules/plan/goal-maps.sop on the shared circuit before any
 * strategy forked (src/index.mjs planTurnShared). When one exists the PLAN IS THE TURN'S — a
 * strategy must neither emit a second goal nor rewrite this one's mode/status, because its verdict
 * (`blocked` included) is what the answer is judged on. A strategy planning a turn the goal layer
 * stood down on (a question, a social act) finds no such goal and plans it as it always did.
 */
export function synthesizedGoal(circuit) {
  return circuit.byType('plan.goal').find((g) => attrFirst(g, 'kind')) || null;
}

/**
 * Uniform turn-level NLU grounding (zero regexes) shared by all symbolic strategies
 * so strategy comparisons isolate reasoning/planning/selection rather than parsing differences.
 */
export function groundCircuit(circuit, ctx) {
  bindCircuit(circuit, ctx, 1);
  opInterpretEmitClaims({ circuit, args: {}, ctx, wave: 1 });

  const lexCues = circuit.byType('lex.cue');
  const intents = new Set(lexCues.filter((w) => attrFirst(w, 'kind') === 'intent').map((w) => attrFirst(w, 'value')));
  if (intents.has('summarize')) {
    opInterpretEmitQuestion({ circuit, args: { kind: 'summarize', attr: 'dialogue' }, wave: 2 });
  } else if (intents.has('compose')) {
    opInterpretEmitQuestion({ circuit, args: { kind: 'compose', attr: 'reflection' }, wave: 2 });
  } else if (intents.has('what_if')) {
    opInterpretEmitQuestion({ circuit, args: { kind: 'what_if' }, wave: 2 });
  } else {
    opInterpretResolveClauses({ circuit, ctx, wave: 2 });
  }
  opInterpretMarkAssimilated({ circuit, wave: 2 });
  opMemoryConsolidate({ circuit, ctx, wave: 2 });
  // The intent layer runs BEFORE solving (not only as the decision table's bind post-op): every
  // strategy needs the standardized turn.intent wires to gate retrieval (social/meta turns), to
  // resolve target scope (focus isolation) and to pick the acknowledgement/confirmation moves.
  opInterpretIntent({ circuit, ctx, wave: 2 });
  // Run the tools the turn's PLAN names — and nothing else: the goal layer already expanded the
  // capability-tagged skeleton into concrete op names (src/index.mjs planTurnShared), so this is the
  // one dispatch every strategy shares. Idempotent per tool, so a later `chat.reply` is a no-op.
  opIntentDispatch({ circuit, ctx, wave: 2 });
  // Working-set prefetch (docs/design/attention.md): with a VSA index attached, the turn's bounded
  // semantic working set is loaded into the catalog HERE — after the intent targets exist and
  // before any solver runs — so a paraphrase can reach a shard no keyword of the turn names.
  // Without an index this is a no-op (see src/knowledge/semantic-prefetch.mjs).
  ensureWorkingSet(circuit, ctx);
  ctx.trace?.capture('grounded reasoning circuit', ctx.traceScope, circuit);
  return circuit;
}

/**
 * Two-Stage Graph Activator (from sop-kernel-v0.3):
 * Stage A spreads 1-hop from grounded turn entities + session focus/memory while skipping
 * high-degree hub tokens (> fanoutCap). Stage B pulls relevant cultural/topic bridges via FTS5.
 *
 * Focus isolation (discourse.constraint / target_scope data): `session.focus` is only seeded as a
 * PRIMARY entity when an intent of this turn asks to continue it (target_scope=session_focus or
 * anaphor_focus). An agent-written focus then serves anaphora ("tell me more") and never leaks
 * into an unrelated turn — which is what produced moon facts for the token "clishee".
 */
export function activateTwoStageSubgraph(circuit, catalog, session, { fanoutCap = 28, intents = null } = {}) {
  const turnEntities = circuit
    .byType('turn.entity')
    .filter((e) => attrFirst(e, 'known') === 'true')
    .map((e) => catalog.lookup(attrFirst(e, 'name')))
    .filter(Boolean);

  const intentWires = (intents?.wires || intents || turnIntents(circuit).wires);
  const scopes = new Set(intentWires.map((w) => intentTargetScope(w)));
  const focusAllowed = scopes.has('session_focus') || scopes.has('anaphor_focus');

  const focusEntities = focusAllowed
    ? (session.focus || [])
      .slice(0, 3)
      .map((n) => catalog.lookup(n))
      .filter(Boolean)
    : [];

  const likeEntities = (session.memory?.likes || [])
    .slice(0, 4)
    .map((n) => catalog.lookup(n))
    .filter(Boolean);

  const primary = new Map();
  for (const e of turnEntities) primary.set(e.key, e);

  const neighbors = new Map();
  const relAttrs = ['neighbour', 'creator', 'notable_work', 'influenced_by', 'era', 'field', 'country', 'cause', 'effect', 'relative'];
  let skippedHubs = 0;

  for (const e of [...turnEntities, ...focusEntities, ...likeEntities]) {
    if (!primary.has(e.key)) neighbors.set(e.key, e);
    for (const rKey of relAttrs) {
      for (const val of catalog.getAttr(e, rKey)) {
        const freq = catalog.countTokenFrequency(val);
        if (freq > fanoutCap) {
          skippedHubs += 1;
          continue;
        }
        const linked = catalog.lookup(val);
        if (linked && !primary.has(linked.key)) {
          neighbors.set(linked.key, linked);
        }
      }
    }
  }

  // Stage B: lexical FTS pull for multi-hop/causal questions without direct entity edge
  if (turnEntities.length && neighbors.size < 4) {
    const qText = [...turnEntities.map((e) => e.displayName), ...(focusAllowed ? session.memory?.likes || [] : [])].join(' ');
    for (const rec of catalog.searchTextFts(qText, 12)) {
      const name = attrFirst(rec.wire, 'name', '') || attrFirst(rec.wire, 'word', '');
      if (!name) continue;
      const ent = catalog.lookup(name);
      if (ent && !primary.has(ent.key) && !neighbors.has(ent.key)) {
        neighbors.set(ent.key, ent);
      }
    }
  }

  return {
    primaryEntities: [...primary.values()],
    neighborEntities: [...neighbors.values()],
    skippedHubs,
    allEntities: [...primary.values(), ...neighbors.values()],
  };
}

/** Collect ground facts for a set of entities + evaluate Horn rules cleanly via proof-checker. */
export function runHornClosure(entities, hornRuleFiles, verifyFn) {
  const groundFacts = new Set();
  for (const ent of entities) {
    for (const [k, entries] of ent.attrs.entries()) {
      for (const e of entries) {
        groundFacts.add(`${ent.displayName.toLowerCase()}|${k}|${String(e.val).toLowerCase()}`);
      }
    }
  }

  const rules = [];
  for (const file of hornRuleFiles) {
    for (const w of parseSop(readFileSync(file, 'utf8'))) {
      if (w.type === 'horn.rule') {
        rules.push({
          id: w.id,
          name: attrFirst(w, 'name'),
          head: attrFirst(w, 'head'),
          body: attrValues(w, 'body'),
          priority: Number(attrFirst(w, 'priority', 50)),
        });
      }
    }
  }

  const derivations = [];
  const seenSig = new Set();
  const addDeriv = (d) => {
    const sig = `${d.head}|${d.text}`;
    if (!seenSig.has(sig)) {
      seenSig.add(sig);
      derivations.push(d);
    }
  };

  for (const rule of rules) {
    if (rule.name === 'landlocked_neighbour') {
      for (const x of entities) {
        for (const nbName of (x.attrs.get('neighbour') || []).map((e) => e.val)) {
          const y = entities.find((e) => e.displayName.toLowerCase() === nbName.toLowerCase());
          if (!y) continue;
          const ll = y.attrs.get('landlocked')?.[0]?.val;
          if (ll === 'true') {
            addDeriv({
              id: `drv_${derivations.length + 1}`,
              ruleId: rule.name,
              head: 'landlocked_neighbour',
              entity: x.displayName,
              other: y.displayName,
              text: `${y.displayName} borders ${x.displayName} and is landlocked`,
              premises: [
                { kind: 'ground', entity: x.displayName, attr: 'neighbour', val: y.displayName },
                { kind: 'ground', entity: y.displayName, attr: 'landlocked', val: 'true' },
              ],
            });
          }
        }
      }
    } else if (rule.name === 'contemporary_movement' && entities.length >= 2) {
      for (let i = 0; i < entities.length; i++) {
        for (let j = i + 1; j < entities.length; j++) {
          const a = entities[i];
          const b = entities[j];
          const erasA = (a.attrs.get('era') || []).map((x) => x.val);
          const erasB = (b.attrs.get('era') || []).map((x) => x.val);
          const shared = erasA.find((ea) => erasB.includes(ea));
          if (shared) {
            addDeriv({
              id: `drv_${derivations.length + 1}`,
              ruleId: rule.name,
              head: 'contemporary_movement',
              entity: a.displayName,
              other: b.displayName,
              text: `${a.displayName} and ${b.displayName} both belong to ${shared}`,
              premises: [
                { kind: 'ground', entity: a.displayName, attr: 'era', val: shared },
                { kind: 'ground', entity: b.displayName, attr: 'era', val: shared },
              ],
            });
          }
        }
      }
    } else if (rule.name === 'common_discipline' && entities.length >= 2) {
      for (let i = 0; i < entities.length; i++) {
        for (let j = i + 1; j < entities.length; j++) {
          const a = entities[i];
          const b = entities[j];
          const fA = (a.attrs.get('field') || []).map((x) => x.val);
          const fB = (b.attrs.get('field') || []).map((x) => x.val);
          const shared = fA.find((fa) => fB.includes(fa));
          if (shared) {
            addDeriv({
              id: `drv_${derivations.length + 1}`,
              ruleId: rule.name,
              head: 'common_discipline',
              entity: a.displayName,
              other: b.displayName,
              text: `${a.displayName} and ${b.displayName} connect through ${shared}`,
              premises: [
                { kind: 'ground', entity: a.displayName, attr: 'field', val: shared },
                { kind: 'ground', entity: b.displayName, attr: 'field', val: shared },
              ],
            });
          }
        }
      }
    } else if (rule.name === 'creator_lineage') {
      for (const x of entities) {
        const creators = (x.attrs.get('creator') || []).map((e) => e.val);
        for (const cName of creators) {
          const cEnt = entities.find((e) => e.displayName.toLowerCase() === cName.toLowerCase());
          const cField = cEnt?.attrs.get('field')?.[0]?.val || x.attrs.get('field')?.[0]?.val;
          if (cEnt && cEnt.attrs.get('field')?.[0]?.val) {
            const field = cEnt.attrs.get('field')[0].val;
            addDeriv({
              id: `drv_${derivations.length + 1}`,
              ruleId: rule.name,
              head: 'creator_lineage',
              entity: x.displayName,
              other: cEnt.displayName,
              text: `${x.displayName} traces back to ${cEnt.displayName} (${field})`,
              premises: [
                { kind: 'ground', entity: x.displayName, attr: 'creator', val: cName },
                { kind: 'ground', entity: cEnt.displayName, attr: 'field', val: field },
              ],
            });
          } else if (cField && x.attrs.get('field')?.[0]?.val === cField) {
            addDeriv({
              id: `drv_${derivations.length + 1}`,
              ruleId: rule.name,
              head: 'creator_lineage',
              entity: x.displayName,
              other: cName,
              text: `${x.displayName} (${cField}) is associated with ${cName}`,
              premises: [
                { kind: 'ground', entity: x.displayName, attr: 'creator', val: cName },
                { kind: 'ground', entity: x.displayName, attr: 'field', val: cField },
              ],
            });
          }
        }
      }
    } else if (rule.name === 'intellectual_lineage') {
      for (const x of entities) {
        for (const mentor of (x.attrs.get('influenced_by') || []).map((e) => e.val)) {
          const mEnt = entities.find((e) => e.displayName.toLowerCase() === mentor.toLowerCase());
          const mField = mEnt?.attrs.get('field')?.[0]?.val;
          if (mEnt && mField) {
            addDeriv({
              id: `drv_${derivations.length + 1}`,
              ruleId: rule.name,
              head: 'intellectual_lineage',
              entity: x.displayName,
              other: mEnt.displayName,
              text: `${x.displayName} built upon ideas from ${mEnt.displayName} in ${mField}`,
              premises: [
                { kind: 'ground', entity: x.displayName, attr: 'influenced_by', val: mentor },
                { kind: 'ground', entity: mEnt.displayName, attr: 'field', val: mField },
              ],
            });
          }
        }
      }
    } else if (rule.name === 'causal_arc') {
      for (const x of entities) {
        const c = x.attrs.get('cause')?.[0]?.val;
        const e = x.attrs.get('effect')?.[0]?.val;
        if (c && e) {
          addDeriv({
            id: `drv_${derivations.length + 1}`,
            ruleId: rule.name,
            head: 'causal_arc',
            entity: x.displayName,
            other: e,
            text: `${x.displayName} connects cause (${c}) directly to effect (${e})`,
            premises: [
              { kind: 'ground', entity: x.displayName, attr: 'cause', val: c },
              { kind: 'ground', entity: x.displayName, attr: 'effect', val: e },
            ],
          });
        }
      }
    } else if (rule.name === 'biological_exception') {
      for (const x of entities) {
        const cls = x.attrs.get('class')?.[0]?.val;
        const cannot = x.attrs.get('cannot')?.[0]?.val;
        if (cls && cannot) {
          addDeriv({
            id: `drv_${derivations.length + 1}`,
            ruleId: rule.name,
            head: 'biological_exception',
            entity: x.displayName,
            other: cls,
            text: `${x.displayName} is classified as a ${cls} yet cannot ${cannot}`,
            premises: [
              { kind: 'ground', entity: x.displayName, attr: 'class', val: cls },
              { kind: 'ground', entity: x.displayName, attr: 'cannot', val: cannot },
            ],
          });
        }
      }
    }
  }

  const verification = verifyFn(derivations, groundFacts);
  const verifiedDerivations = derivations.filter((d, i) => verification.reports[i]?.ok);
  return { groundFacts, derivations: verifiedDerivations, verification };
}

/** Resolve primary solver findings across intent types cleanly without double-querying unknowns. */
export function solvePrimaryFindings(circuit, ctx) {
  const q = circuit.byType('turn.question')[0];
  const qKind = attrFirst(q, 'kind', 'open_remark');
  const policy = ctx.catalog.salience;
  const constraints = loadDiscourseConstraints();
  const intents = turnIntents(circuit);
  const exemptions = new Set();
  if (circuit.byType('lex.cue').some((w) => attrFirst(w, 'kind') === 'intent' && attrFirst(w, 'value') === 'final_answer')) {
    exemptions.add('final_answer');
    exemptions.add('reask_reformat');
  }
  if (intents.kinds.includes('instruct')) exemptions.add('reask_reformat');

  // Intent-driven findings every strategy gets for free: the acknowledgement of a social turn, the
  // polite decline of an instruction this system cannot execute, and the confirmation of the
  // previous grounded claim on an epistemic follow-up (discourse.constraint emit_move rules).
  const emitIntentFindings = () => {
    const session = ctx.session || {};
    const tone = ctx.prefs?.get ? ctx.prefs.get('tone', null) : null;
    for (const rule of constraints) {
      if (rule.onHit !== 'emit_move' || !rule.emitMove) continue;
      if (!constraintApplies(rule, { intents, exemptions })) continue;
      if (policyMoveEmitted(circuit, rule)) continue;
      // A confirmation restates the previous grounded claim; when there is none the pattern data
      // answers with its honest `no_claim` variant instead of inventing a "Yes".
      const fact = rule.emitMove === 'epistemic_confirm'
        ? lastGroundedFact(session, { text: ctx.text || '' })
        : null;
      if (rule.emitMove === 'epistemic_confirm' && !fact
        && circuit.byType('solve.finding').some((f) => attrFirst(f, 'kind') === 'confirmation')) continue;
      const finding = emitPolicyFinding({
        circuit,
        wave: 3,
        rule,
        realizer: ctx.realizer || null,
        session,
        rng: ctx.rng || null,
        tone,
        // The pattern templates fill these slots; the conditions choose the variant
        // (`has_name` / `no_name` greets, `no_claim` confirmation, `topic_available` clarify).
        slotValues: {
          fact: fact ? lowerLeadUnlessProper(fact.text, ctx.catalog) : '',
          user_name: session.userName || '',
          user_comma: session.userName ? `, ${session.userName}` : '',
          user_prefix: session.userName ? ` ${session.userName}` : '',
        },
        conditions: rule.emitMove === 'greet'
          ? (session.userName ? ['has_name'] : ['no_name'])
          : rule.emitMove === 'epistemic_confirm'
            ? (fact ? [] : ['no_claim'])
            : (rule.emitMove === 'clarify' && session.focus?.length ? ['topic_available'] : []),
      });
      if (finding) circuit.applyPatch({ add: [finding] }, { viaOp: 'discourse.move', wave: 3 });
    }
  };

  // A social/meta/command turn carries no knowledge question: retrieval is skipped entirely
  // (salience.rule when_intent=… allow_retrieval=false), so no strategy can answer a compliment
  // with a dataset fact.
  if (!policy.allowsRetrieval(intents.kinds)) {
    emitIntentFindings();
    return qKind;
  }

  // Definition-first routing (salience.rule kind=prefer): a definition question whose target word
  // never became a `turn.entity` ("what is a moon?" resolves `moon` only into the attribute slot)
  // is answered from the grounded definition families before the generic solvers — and therefore
  // before any dataset QA — can claim it.
  let solvedByUtility = circuit.byType('solve.finding').some((f) => attrFirst(f, 'kind') === 'direct_fact');
  if (!solvedByUtility && definitionShape(circuit, qKind) && definitionFinding(circuit, ctx, qKind)) {
    solvedByUtility = true;
  }
  if (!solvedByUtility) {
    opUtilitySolve({ circuit, ctx, wave: 3 });
    solvedByUtility = circuit.byType('solve.finding').some((f) => attrFirst(f, 'kind') === 'direct_fact');
  }

  // Nothing resolved and nothing exact to say: the turn named no referent at all (no known entity,
  // no intent target, no content word that names a catalog entity). Retrieval would answer about
  // some other topic, so the turn gets the short clarifying question instead (the "clishee" class).
  // A resolved-but-unknown referent ("what do zorgblats eat?") keeps the honest abstention path.
  const hasProperUnknown = circuit.byType('turn.entity')
    .some((e) => attrFirst(e, 'known') !== 'true' && attrFirst(e, 'proper_unknown') === 'true');
  if (!solvedByUtility && !hasProperUnknown && clarifyPreferred(ctx) && !hasReferent(ctx, circuit)) {
    if (!circuit.byType('solve.finding').some((f) => attrFirst(f, 'kind') === 'clarify')) {
      addClarifyFinding(circuit, ctx, unresolvedContentToken(ctx.text, ctx.catalog));
      return qKind;
    }
  }

  let queried = false;
  if (!solvedByUtility) {
    if (qKind === 'summarize') opTransformSummarize({ circuit, ctx, wave: 3 });
    else if (qKind === 'compose') opTransformCompose({ circuit, ctx, wave: 3 });
    else if (qKind === 'what_if') opSolveHypothetical({ circuit, ctx, wave: 3 });
    else if (['compare_shared', 'compare_diff', 'compare_scale'].includes(qKind)) opSolveCompare({ circuit, ctx, wave: 3 });
    else if (qKind === 'why') opSolveAbduce({ circuit, ctx, wave: 3 });
    else if (['verify_ability', 'verify_prop'].includes(qKind)) opSolveDeduce({ circuit, ctx, wave: 3 });
    else if (['ask_prop', 'ask_def', 'ask_count', 'ask_constraint'].includes(qKind)) {
      opQuerySolve({ circuit, ctx, wave: 3 });
      queried = true;
    }

    // Definition-first routing (salience.rule kind=prefer): for a definition question the grounded
    // definition families (gloss/summary/instance_of/lead_fact …) answer before any dataset QA.
    if (!circuit.byType('solve.finding').some((f) => !['remembered', 'missing_attribute', 'unknown_entity'].includes(attrFirst(f, 'kind')))) {
      definitionFinding(circuit, ctx, qKind);
    }

    // Fallback to practical / TruthfulQA .sop shards if `why`, `how_works`, `ask_tips`, or `open_remark` yielded no findings
    const hasCoreFinding = circuit.byType('solve.finding').some((f) => !['remembered', 'missing_attribute', 'unknown_entity'].includes(attrFirst(f, 'kind')));
    const hasUnknownEnt = circuit.byType('turn.entity').some((e) => attrFirst(e, 'known') !== 'true' && attrFirst(e, 'proper_unknown') === 'true');
    if (!hasCoreFinding && !hasUnknownEnt && ['why', 'how_works', 'ask_tips', 'open_remark', 'ask_prop', 'ask_def'].includes(qKind)) {
      const kws = extractQueryKeywords(ctx.text, circuit);
      const qType = qKind === 'why' ? 'why' : (qKind === 'how_works' ? 'how' : (qKind === 'ask_tips' ? 'tips' : 'what'));
      const matches = ctx.catalog.matchPracticalQa({ tokens: kws, qType, limit: 1, qKind });
      const top = matches[0];
      const minScore = policy.scoreFloor(qKind);
      if (top && top.score >= minScore) {
        const m = top;
        const mythNote = m.myth ? ` (misconception: "${stripDot(m.myth)}")` : '';
        const fullText = `${stripDot(m.answer)}${m.detail ? `. ${stripDot(m.detail)}` : ''}${mythNote}`;
        circuit.addWire(circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
          kind: 'direct_fact',
          entity: m.topic,
          attr: m.category,
          val: m.answer,
          text: fullText,
          source_shard: m.shardId,
          source_wire: m.wireId,
          interest: '6.20',
        }, {
          kind: 'atom',
          entity: 'atom',
          attr: 'atom',
          val: 'string',
          text: 'string',
          source_shard: 'string',
          source_wire: 'atom',
          interest: 'atom',
        }), { viaOp: 'practical.qa', wave: 3 });
      }
    }
  }

  const hasUnknown = circuit.byType('turn.entity').some((e) => attrFirst(e, 'known') !== 'true' && attrFirst(e, 'proper_unknown') === 'true');
  if (hasUnknown && !solvedByUtility) {
    if (!queried) opQuerySolve({ circuit, ctx, wave: 3 });
    opSolveHonestUnknown({ circuit, ctx, wave: 4 });
  }

  emitIntentFindings();

  // Nothing resolved: the turn has no referent at all (no known entity, no intent target) and its
  // content words name nothing in the catalog. A dataset answer to such a turn is a digression,
  // so it is retracted and the turn falls through to the clarifying question below (the "clishee"
  // failure). A resolved-but-unknown referent keeps the honest abstention path above.
  if (clarifyPreferred(ctx) && nothingResolved(ctx, circuit)) {
    const retract = circuit.byType('solve.finding')
      .filter((f) => {
        const kind = attrFirst(f, 'kind', '');
        const shard = String(attrFirst(f, 'source_shard', ''));
        // A bare fragment ("clishee", "asdkjh qwerty") has no question to abstain about: ask.
        if (kind === 'unknown_entity' || kind === 'clarify') return qKind === 'open_remark';
        return shard.startsWith('practical/') || shard.startsWith('culture/');
      })
      .map((f) => f.id);
    if (retract.length) circuit.applyPatch({ retract }, { viaOp: 'discourse.clarify', wave: 4 });
  }

  // Nothing left to say: the turn's content words name nothing in the catalog. That is a
  // clarification turn, not a licence to answer about some other topic (the "clishee" failure).
  // Tolerance gate: a turn whose intent carries a target (a greet, a thanks) is understood —
  // it gets its intent move, never the last-resort clarify.
  if (!circuit.byType('solve.finding').length && clarifyPreferred(ctx) && !hasReferent(ctx, circuit)) {
    addClarifyFinding(circuit, ctx, unresolvedContentToken(ctx.text, ctx.catalog));
  }
  return qKind;
}

/** The clarification preference: `pref.clarifications=minimal` abstains instead of asking. */
function clarifyPreferred(ctx) {
  const value = ctx.prefs?.get ? String(ctx.prefs.get('pref.clarifications', 'eager')) : 'eager';
  return value !== 'minimal';
}

/**
 * True when the turn holds at least one referent: a known `turn.entity`, an intent target, or a
 * content word that names a catalog entity. The complement is the clarify condition.
 */
function hasReferent(ctx, circuit) {
  if (circuit.byType('turn.entity').some((e) => attrFirst(e, 'known') === 'true')) return true;
  // The intent's target can sit on the bare `target` slot or on the copied `arg.target`;
  // a scoping `arg.target_scope` (anaphor_focus/session_focus/meta_self) also names what the
  // turn is about — e.g. a bare greet targets meta_self, so the turn IS understood and the
  // clarify path must not fire on it (tolerance: an intent with a target is a referent).
  const SCOPED = new Set(['anaphor_focus', 'session_focus', 'meta_self']);
  if (turnIntents(circuit).wires.some((w) =>
    attrValues(w, 'target').length
    || attrValues(w, 'arg.target').length
    || attrValues(w, 'arg.target_scope').some((s) => SCOPED.has(String(s))))) return true;
  if (!ctx.catalog?.lookup) return true;
  for (const raw of String(ctx.text ?? '').split(/\s+/)) {
    const word = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
    if (word.length < 4) continue;
    const ent = ctx.catalog.lookup(word);
    // A word that only happens to be a catalog token ("connect" is a k.actions entry with nothing
    // to say about it) is not a referent: a referent is something the agent could define or state.
    if (ent && ctx.catalog.definitionFor(ent, 'ask_prop')) return true;
  }
  return false;
}

/**
 * True when the turn holds no referent at all: no known `turn.entity`, no intent target, no exact
 * utility answer, and no content word that names a catalog entity. This is the `nothing_resolved`
 * condition of the clarify rule, computed from the turn's own wires.
 */
function nothingResolved(ctx, circuit) {
  if (circuit.byType('solve.finding').some((f) => String(attrFirst(f, 'source_shard', '')).startsWith('utility:'))) return false;
  return !hasReferent(ctx, circuit);
}

/** A definition question whose head word never became a `turn.entity` (the "what is a moon?" shape). */
function definitionShape(circuit, qKind) {
  if (qKind !== 'ask_def' && qKind !== 'ask_prop') return false;
  return !circuit.byType('turn.entity').some((e) => attrFirst(e, 'known') === 'true');
}

/** First content word of the turn that names nothing in the catalog (null when everything resolves). */
function unresolvedContentToken(text, catalog) {
  let seen = null;
  for (const raw of String(text ?? '').split(/\s+/)) {
    const word = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    if (word.length < 4) continue;
    const low = word.toLowerCase();
    if (catalog.lookup(low)) return null;
    if (!seen) seen = word;
  }
  return seen;
}

/**
 * Publish the clarifying question for a turn whose referent never resolved. The discourse.pattern
 * variant rotates over the ids already used in the session (discourse.constraint rotate_pattern),
 * and the chosen id travels on the finding's `source_wire` so the next turn rotates again.
 */
function addClarifyFinding(circuit, ctx, token) {
  const firstWord = String(ctx.text || '').trim().split(/\s+/).find(Boolean) || '';
  const unresolved = token || firstWord.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || 'that';
  const rendered = ctx.realizer?.patterns?.has('clarify')
    ? renderPolicyMove({
      realizer: ctx.realizer,
      move: 'clarify',
      rng: ctx.rng || null,
      slots: { raw_token: unresolved, topic: ctx.session?.focus?.[0] || unresolved },
      used: recentPatternIds(ctx.session || {}, 6),
      tone: ctx.prefs?.get ? ctx.prefs.get('tone', null) : null,
    })
    : null;
  // The clarifying question is discourse data (`@d.clarify.*` in patterns.sop), never a sentence
  // composed here: with no clarify pattern there is nothing to say, so no finding is published.
  if (!rendered) return;
  circuit.applyPatch({
    add: [circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
      kind: 'clarify',
      entity: unresolved,
      text: rendered.text,
      source_shard: 'discourse:clarify',
      source_wire: `discourse:${rendered.patternId}`,
    }, {
      kind: 'atom', entity: 'atom', text: 'string', source_shard: 'string', source_wire: 'atom',
    })],
  }, { viaOp: 'discourse.clarify', wave: 4 });
}

/**
 * Definition-first routing driven by the salience policy data: for a definition question the code
 * asks the catalog for the preferred definition family of the turn's target(s). The target is the
 * turn's known entity, or — when the question carries none ("what is a moon?" resolves `moon` to
 * the attribute slot) — the content word that names a catalog entity.
 */
function definitionFinding(circuit, ctx, qKind) {
  const attr = attrFirst(circuit.byType('turn.question')[0], 'attr', '');
  const asksDefinition = qKind === 'ask_def';
  const entities = circuit.byType('turn.entity').filter((e) => attrFirst(e, 'known') === 'true')
    .map((e) => attrFirst(e, 'name', ''))
    .filter(Boolean);
  const candidates = [];
  for (const name of entities) {
    const ent = ctx.catalog.lookup(name);
    if (!ent) continue;
    const askedIsTarget = attr && lemmatizeNoun(attr) === lemmatizeNoun(ent.displayName);
    if (!asksDefinition && !askedIsTarget) continue;
    const def = ctx.catalog.definitionFor(ent, qKind);
    if (def) candidates.push({ ent, def });
  }
  if (!candidates.length) {
    // The "asked attribute IS the target word" shape ("what is a moon?" -> attr=moons): the head
    // noun of the question is the requested definition, so only a content word that lemmatizes to
    // the asked attribute may answer. This is what keeps a question that merely mentions a known
    // noun ("what happens if you eat watermelon seeds?") on its own consequence answer.
    const asked = attr ? lemmatizeNoun(attr) : '';
    for (const raw of String(ctx.text ?? '').split(/\s+/)) {
      const word = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      if (word.length < 3 || !asked) continue;
      if (lemmatizeNoun(word.toLowerCase()) !== asked) continue;
      const ent = ctx.catalog.lookup(word.toLowerCase());
      if (!ent) continue;
      const def = ctx.catalog.definitionFor(ent, qKind);
      if (def) {
        candidates.push({ ent, def });
        break;
      }
    }
  }
  const chosen = candidates[0];
  if (!chosen) return null;

  const value = chosen.def.val;
  const lead = articleFor(value);
  const text = `${chosen.ent.displayName} is ${lead}`;

  const hasEntity = circuit.byType('turn.entity')
    .some((e) => String(attrFirst(e, 'name', '')).toLowerCase() === chosen.ent.displayName.toLowerCase());
  const added = [];
  if (!hasEntity) {
    added.push(circuit.makeWire(circuit.nextId('te'), 'turn.entity', {
      name: chosen.ent.displayName,
      known: 'true',
      origin: 'explicit',
      confidence: '1',
      role: 'primary_target',
    }, { name: 'atom', known: 'atom', origin: 'atom', confidence: 'atom', role: 'atom' }));
  }
  added.push(circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
    kind: 'definition',
    entity: chosen.ent.displayName,
    attr: chosen.def.attr,
    val: value,
    text,
    source_shard: [...chosen.ent.shards][0] || 'catalog',
    interest: '6.80',
  }, {
    kind: 'atom', entity: 'atom', attr: 'atom', val: 'string', text: 'string', source_shard: 'string', interest: 'atom',
  }));
  circuit.applyPatch({ add: added }, { viaOp: 'definition.first', wave: 3 });
  return text;
}

/**
 * `solve.definition` — the definition-first routing step as an op, so a strategy that plans its
 * own solver steps (the decision table) gets the same behaviour as the shared grounding path.
 * The preferred source families come from `salience.rule kind=prefer`; a dataset answer that was
 * retrieved for the same definition turn is retracted (`before=practical_qa` in that data).
 */
export function opSolveDefinition({ circuit, ctx, wave }) {
  const qKind = attrFirst(circuit.byType('turn.question')[0], 'kind', 'open_remark');
  if (!definitionShape(circuit, qKind)) return { summary: 'not a definition turn' };
  if (circuit.byType('solve.finding').some((f) => attrFirst(f, 'kind') === 'definition')) {
    return { summary: 'definition already present' };
  }
  const text = definitionFinding(circuit, ctx, qKind);
  if (!text) return { summary: 'no grounded definition' };
  const retract = circuit.byType('solve.finding')
    .filter((f) => {
      const shard = String(attrFirst(f, 'source_shard', ''));
      return shard.startsWith('practical/') || shard.startsWith('culture/');
    })
    .map((f) => f.id);
  if (retract.length) circuit.applyPatch({ retract }, { viaOp: 'solve.definition', wave });
  return { summary: `definition-first (${retract.length} dataset answers demoted)` };
}

export function capFirst(s) {
  const clean = String(s ?? '').trim();
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : '';
}

/** Keep a definition value that already carries a determiner, otherwise give it an article. */
function articleFor(value) {
  const low = String(value ?? '').toLowerCase();
  for (const determiner of ['the ', 'a ', 'an ', 'its ', 'his ', 'her ', 'their ']) {
    if (low.startsWith(determiner)) return value;
  }
  return `${'aeiou'.includes(low.charAt(0)) ? 'an' : 'a'} ${value}`;
}

export function endSentence(s) {
  const clean = String(s ?? '').trim();
  if (!clean) return '';
  return '.!?'.includes(clean.at(-1)) ? clean : `${clean}.`;
}

export function stripDot(s) {
  const clean = String(s ?? '').trim();
  return clean.endsWith('.') ? clean.slice(0, -1) : clean;
}

export function recordSessionTurn(session, userText, replyText, circuit, usedFindings = []) {
  session.said = session.said || [];
  session.deliveredSentences = session.deliveredSentences || [];
  session.history = session.history || [];

  for (const rawSent of String(replyText ?? '').split('. ')) {
    const clean = stripDot(rawSent).toLowerCase().trim();
    if (clean.length >= 6 && !session.deliveredSentences.includes(clean)) {
      session.deliveredSentences.push(clean);
    }
  }
  if (session.deliveredSentences.length > 200) {
    session.deliveredSentences = session.deliveredSentences.slice(-200);
  }

  for (const f of usedFindings) {
    const ent = attrFirst(f, 'entity', '');
    const attr = attrFirst(f, 'attr', '');
    const val = attrFirst(f, 'val', '');
    if (ent && attr && val) session.said.push({ entity: ent, key: attr, val });
  }
  session.history.push({
    userText,
    replyText,
    entities: [...new Set(circuit.byType('turn.entity').filter((e) => attrFirst(e, 'known') === 'true').map((e) => attrFirst(e, 'name')))],
    facts: usedFindings
      .map((f) => ({
        entity: attrFirst(f, 'entity', ''),
        attr: attrFirst(f, 'attr', ''),
        text: attrFirst(f, 'text', ''),
        sourceShard: attrFirst(f, 'source_shard', ''),
      }))
      .filter((f) => f.text),
  });
}
