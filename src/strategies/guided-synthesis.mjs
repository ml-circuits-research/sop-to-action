import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { verifyProofTree } from '../core/proof-checker.mjs';
import { attrFirst } from '../core/sop.mjs';
import { processEpisodicAndQud, tryResolveQudTurn } from '../rewriters/episodic-qud.mjs';
import { opExploreSerendipity } from '../rewriters/solvers.mjs';
import { opUtilitySolve } from '../rewriters/utility-solvers.mjs';
import {
  activateTwoStageSubgraph,
  capFirst,
  endSentence,
  groundCircuit,
  recordSessionTurn,
  runHornClosure,
  solvePrimaryFindings,
  stripDot,
} from './shared-grounding.mjs';

const HORN_FILE = fileURLToPath(new URL('../../knowledge/rules/horn-regression/rules.sop', import.meta.url));

function normalizeSentence(raw) {
  return endSentence(capFirst(String(raw ?? '').trim()));
}

function leadSignature(text) {
  return String(text ?? '').trim().toLowerCase().split(' ').filter(Boolean).slice(0, 2).join(' ');
}

function unquoteSop(tok) {
  const s = String(tok ?? '');
  return (s.startsWith('"') && s.endsWith('"')) ? s.slice(1, -1) : s;
}

function hasDigit(s) {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 48 && c <= 57) return true;
  }
  return false;
}

function dedupCandidateClauses(clauses, deliveredList = [], { filterDelivered = false } = {}) {
  const deliveredSet = new Set(deliveredList);
  const kept = [];
  for (const c of clauses) {
    const clean = normalizeSentence(c);
    if (!clean) continue;
    // Reject bare fragment stubs like "An animal." unless they carry numeric/greeting content
    const leadWord = stripDot(clean).toLowerCase().split(' ', 1)[0];
    const wordCount = stripDot(clean).split(' ').filter(Boolean).length;
    if (wordCount <= 2 && !hasDigit(clean) && !['hi', 'hey', 'hello', 'yes', 'no'].includes(leadWord)) continue;
    const low = clean.toLowerCase();
    const coreLow = stripDot(clean).toLowerCase().trim();
    if (filterDelivered && deliveredSet.has(coreLow)) continue;
    const isDuplicate = kept.some((existing) => {
      const eLow = existing.toLowerCase();
      if (eLow === low) return true;
      const eHead = eLow.slice(0, Math.min(36, eLow.length));
      const cHead = low.slice(0, Math.min(36, low.length));
      return eLow.includes(cHead) || low.includes(eHead);
    });
    if (!isDuplicate) kept.push(clean);
  }
  return kept;
}

/**
 * Strategy 4: `guided-synthesis` (Combined Symbolic Strategy).
 * Unifies:
 *   1) Two-Stage Graph Activation (`fanoutCap`) + FTS5 culture/entity lookup,
 *   2) Positive Horn multi-hop closure checked by `proof-checker.mjs`,
 *   3) Multi-branch SSA overlay candidate plans (`withOverlay` + `contentHash`),
 *   4) Constraint validation (no ungrounded claims, no repeats, no canned clichés) +
 *      Lexicographic selection + organic natural prose weaving tuned to dialogue pacing.
 */
export class GuidedSynthesisStrategy {
  constructor({ hornFile = HORN_FILE, fanoutCap = 28 } = {}) {
    this.name = 'guided-synthesis';
    this.hornFile = hornFile;
    this.fanoutCap = fanoutCap;
  }

  async run(initialCircuit, ctx) {
    const { text, catalog, session, rng } = ctx;
    const base = initialCircuit.fork();
    groundCircuit(base, ctx);

    // 1. Check fast QUD follow-ups / repairs, then exact symbolic utility/logic solvers before episodic assimilation
    const earlyQud = tryResolveQudTurn({ text, circuit: base, ctx });
    let epiRes = earlyQud
      ? { handled: true, mode: earlyQud.kind, findings: [earlyQud], verification: { verifiedCount: 0 } }
      : { handled: false, mode: null, findings: [], verification: { verifiedCount: 0 } };

    if (!epiRes.handled) {
      opUtilitySolve({ circuit: base, ctx, wave: 3 });
      const solvedUtility = base.byType('solve.finding').some((f) => attrFirst(f, 'kind') === 'direct_fact');
      if (!solvedUtility) {
        epiRes = await processEpisodicAndQud({ text, circuit: base, ctx });
      }
    }
    let qKind;
    let subgraph = { allEntities: [], primaryEntities: [], skippedHubs: 0 };
    let hornRes = { verification: { verifiedCount: 0 }, derivations: [] };

    if (epiRes.handled && epiRes.findings.length) {
      qKind = epiRes.mode || 'episodic_qud';
      const epiWires = epiRes.findings.map((f) => base.makeWire(base.nextId('sf'), 'solve.finding', {
        kind: f.kind || 'direct_fact',
        entity: f.entity || undefined,
        attr: f.attr || undefined,
        val: f.val !== undefined ? String(f.val) : undefined,
        text: f.text,
        source_shard: f.sourceShard || 'utility:episodic',
        interest: '6.50',
      }, {
        kind: 'atom',
        entity: 'atom',
        attr: 'atom',
        val: 'string',
        text: 'string',
        source_shard: 'string',
        interest: 'atom',
      }));
      base.applyPatch({ add: epiWires }, { viaOp: 'episodic.qud', wave: 3 });
      hornRes = { verification: { verifiedCount: epiRes.verification?.verifiedCount || 0 }, derivations: [] };
    } else {
      subgraph = activateTwoStageSubgraph(base, catalog, session, { fanoutCap: this.fanoutCap });
      qKind = solvePrimaryFindings(base, ctx);
      hornRes = runHornClosure(subgraph.allEntities, [this.hornFile], verifyProofTree);
    }

    // Social intents key on the turn's intent KIND, not on the question attr: a bare greet
    // carries turn.question kind=greet attr=general; a CONTENT greet ("Hello, I just saw a
    // penguin") carries turn.question kind=open_remark but turn.intent kind=greet with the
    // named thing as its target — the intent is authoritative for social moves.
    const turnKind = attrFirst(base.byType('turn.question')[0], 'kind', '');
    const intentKind = attrFirst(base.byType('turn.intent')[0], 'kind', '');
    const isGreetTurn = qKind === 'greet' || turnKind === 'greet' || intentKind === 'greet';

    const findings = base.byType('solve.finding');
    const remembered = findings.filter((f) => attrFirst(f, 'kind') === 'remembered');
    const unknowns = findings.filter((f) => attrFirst(f, 'kind') === 'unknown_entity');
    const missing = findings.filter((f) => attrFirst(f, 'kind') === 'missing_attribute');
    const primary = findings.filter((f) => !['remembered', 'unknown_entity', 'missing_attribute', 'serendipity', 'memory_bridge'].includes(attrFirst(f, 'kind')));

    const saidKeys = new Set((session.said || []).map((s) => `${s.entity}|${s.key}|${s.val}`));
    const focusSet = new Set(subgraph.primaryEntities.map((e) => e.displayName.toLowerCase()));

    // Pick best causal/mechanism detail not already emitted by primary solver
    let causalDetail = null;
    for (const ent of subgraph.primaryEntities) {
      for (const attr of ['causal_fact', 'colour_why', 'about', 'detail_fact', 'effect', 'cause']) {
        const val = catalog.getAttr(ent, attr)[0];
        if (!val) continue;
        if (saidKeys.has(`${ent.displayName}|${attr}|${val}`)) continue;
        const already = primary.some((p) => attrFirst(p, 'text', '').toLowerCase().includes(val.toLowerCase().slice(0, 26)));
        if (already) continue;
        causalDetail = { entity: ent.displayName, attr, val, text: stripDot(val) };
        break;
      }
      if (causalDetail) break;
    }

    // Pick best proof-checked Horn multi-hop link touching current topic or session context
    const hornBridge = hornRes.derivations.find((d) =>
      (focusSet.has(d.entity.toLowerCase()) || focusSet.has(String(d.other || '').toLowerCase()))
      && !saidKeys.has(`${d.entity}|horn|${d.text}`)
      && !primary.some((p) => attrFirst(p, 'text', '').toLowerCase().includes(d.text.toLowerCase().slice(0, 26))),
    ) || null;

    // Pick organic cross-domain link to user memory likes (only if relevant or open turn)
    let memoryLink = null;
    for (const like of session.memory?.likes || []) {
      const likeEnt = catalog.lookup(like);
      if (!likeEnt) continue;
      if (focusSet.has(likeEnt.key)) continue;

      // Check shared field/era/attribute with current turn entity, OR local bridge.assoc
      let bridgeSentence = null;
      for (const ent of subgraph.primaryEntities) {
        const sharedEra = catalog.getAttr(ent, 'era').find((v) => catalog.getAttr(likeEnt, 'era').includes(v));
        const sharedField = catalog.getAttr(ent, 'field').find((v) => catalog.getAttr(likeEnt, 'field').includes(v));
        const sharedTrait = sharedEra || sharedField;
        if (sharedTrait) {
          bridgeSentence = `Given your interest in ${likeEnt.displayName}, both connect through ${sharedTrait}`;
          break;
        }
      }
      if (!bridgeSentence && (qKind === 'open_remark' || isGreetTurn || qKind === 'compose')) {
        const lf = catalog.getAttr(likeEnt, 'causal_fact')[0] || catalog.getAttr(likeEnt, 'lead_fact')[0] || catalog.getAttr(likeEnt, 'about')[0];
        if (lf && !saidKeys.has(`${likeEnt.displayName}|memory_link|${lf}`)) {
          bridgeSentence = `Thinking about ${likeEnt.displayName} too — ${lf.charAt(0).toLowerCase() + stripDot(lf).slice(1)}`;
        }
      }
      if (!bridgeSentence) {
        // Also check declared bridge.assoc rules
        for (const b of catalog.bridgeAssocs || []) {
          const mems = (b.attrs?.memory_like || []).map((v) => v.toLowerCase());
          const trigs = (b.attrs?.trigger || []).map((v) => v.toLowerCase());
          const lowText = text.toLowerCase();
          if (mems.includes(like.toLowerCase()) && trigs.some((t) => lowText.includes(t))) {
            bridgeSentence = unquoteSop(b.attrs?.text?.[0]) || null;
            break;
          }
        }
      }
      if (bridgeSentence && !saidKeys.has(`${likeEnt.displayName}|mem_bridge|${bridgeSentence}`)) {
        memoryLink = { entity: likeEnt.displayName, text: bridgeSentence };
        break;
      }
    }

    // Only pick unprompted cultural lead when user explicitly opened a topic (never on bare "Hello!" or name introductions)
    const deliveredSet = new Set(session.deliveredSentences || []);
    let openCultureLead = null;
    if (!primary.length && !unknowns.length && qKind === 'open_remark' && subgraph.primaryEntities.length > 0) {
      const pool = [...subgraph.primaryEntities, ...subgraph.neighborEntities];
      const richPool = pool.filter((e) => {
        const f = catalog.getAttr(e, 'lead_fact')[0] || catalog.getAttr(e, 'about')[0] || catalog.getAttr(e, 'colour_why')[0];
        return f && stripDot(f).split(' ').length >= 5 && !deliveredSet.has(stripDot(f).toLowerCase());
      });
      const chosen = richPool.length ? rng.pickWeighted(richPool, (e) => e.attrs.size) : null;
      if (chosen) {
        const f1 = catalog.getAttr(chosen, 'lead_fact')[0] || catalog.getAttr(chosen, 'about')[0] || catalog.getAttr(chosen, 'colour_why')[0];
        const f2 = catalog.getAttr(chosen, 'causal_fact')[0] || catalog.getAttr(chosen, 'detail_fact')[0];
        openCultureLead = { entity: chosen.displayName, f1, f2 };
        session.focus = [chosen.displayName, ...(session.focus || []).filter((x) => x !== chosen.displayName)].slice(0, 6);
      }
    }

    // Synthesize 3–4 SSA candidate plans via Circuit.withOverlay + contentHash
    const candidates = [];
    const seenHashes = new Set();

    const makeCandidate = (modeName, clauseList, { isConcise = false, priorityTier = 1, usedList = [], rewriteReason = null, allowRepeatPrimary = true } = {}) => {
      const deduped = dedupCandidateClauses(clauseList, session.deliveredSentences || [], { filterDelivered: !allowRepeatPrimary });
      if (!deduped.length) return;
      const replyText = deduped.join(' ');
      const overlayWires = [
        base.makeWire('pg1', 'plan.goal', { mode: qKind, status: 'ready' }, { mode: 'atom', status: 'atom' }),
        base.makeWire('dm1', 'discourse.move', { order: '1', move: modeName }, { order: 'atom', move: 'atom' }),
        base.makeWire('reply1', 'chat.reply', { text: replyText }, { text: 'string' }),
      ];
      if (rewriteReason) {
        overlayWires.push(base.makeWire(base.nextId('rw'), 'plan.rewrite', {
          reason: rewriteReason,
          new_cap: modeName,
          by_rule: 'guided_synthesis',
        }, { reason: 'atom', new_cap: 'atom', by_rule: 'atom' }));
      }
      const candCircuit = base.withOverlay(overlayWires, [], {
        wave: 5,
        phase: 'guided_synthesis',
        branch: modeName,
        verifiedHorn: hornRes.verification.verifiedCount,
      });

      const h = candCircuit.contentHash();
      if (seenHashes.has(h)) return;
      seenHashes.add(h);
      candidates.push({ circuit: candCircuit, modeName, replyText, isConcise, priorityTier, usedList, sentCount: deduped.length });
    };

    // Prefix ack naturally if user introduced themselves or shared a preference
    const ackClauses = [];
    if (remembered.length) {
      const nm = remembered.find((f) => attrFirst(f, 'attr') === 'name');
      const likes = remembered.filter((f) => attrFirst(f, 'attr') === 'likes').map((f) => attrFirst(f, 'val'));
      const uName = nm ? attrFirst(nm, 'val') : session.userName;
      if (likes.length && primary.length === 0 && !openCultureLead) {
        ackClauses.push(`Good to meet you${uName ? `, ${uName}` : ''} — I'll remember that you enjoy ${likes.join(' and ')}`);
      } else if (likes.length) {
        ackClauses.push(`Glad to meet you${uName ? `, ${uName}` : ''}; ${likes.join(' and ')} ${likes.length > 1 ? 'give' : 'gives'} us plenty of great material`);
      } else if (uName) {
        ackClauses.push(`Nice to meet you, ${uName}`);
      }
    }

    if (unknowns.length) {
      const uPart = unknowns.map((f) => attrFirst(f, 'text')).join('; ');
      const anchorPart = primary.length
        ? `What I can confirm from my circuits is that ${attrFirst(primary[0], 'text').charAt(0).toLowerCase() + stripDot(attrFirst(primary[0], 'text')).slice(1)}`
        : '';
      makeCandidate('honest_unknown_branch', [...ackClauses, uPart, anchorPart], {
        priorityTier: 3,
        usedList: [...remembered, ...unknowns, ...primary.slice(0, 1)],
        rewriteReason: 'unknown_entity',
      });
    } else if (qKind === 'summarize' || qKind === 'compose') {
      const hornTag = hornBridge ? `Across those topics, ${hornBridge.text.charAt(0).toLowerCase() + hornBridge.text.slice(1)}` : '';
      makeCandidate(`meta_${qKind}`, [...ackClauses, ...primary.map((f) => attrFirst(f, 'text')), hornTag], {
        priorityTier: 3,
        usedList: [...remembered, ...primary],
      });
    } else if (primary.length) {
      const hasException = primary.some((f) => attrFirst(f, 'kind') === 'class_exception');
      const isUtilityOrPractical = primary.some((f) => ['utility:math', 'utility:units', 'utility:logic', 'utility:episodic', 'session.self', 'session.meta', 'k.wsd.sense', 'k.kinds+k.animals'].includes(attrFirst(f, 'source_shard')) || attrFirst(f, 'source_shard', '').startsWith('practical/') || attrFirst(f, 'source_shard', '').startsWith('local:wsd') || ['epistemic_confirm', 'user_identity', 'critique_ack', 'social', 'status'].includes(attrFirst(f, 'attr')));
      const pTexts = primary.slice(0, 2).map((f) => attrFirst(f, 'text'));

      if (isUtilityOrPractical) {
        makeCandidate('utility_direct_branch', [...ackClauses, ...pTexts], {
          isConcise: true,
          priorityTier: 3,
          usedList: [...remembered, ...primary.slice(0, 2)],
        });
      } else {
        // Branch A: Primary + Causal Mechanism + Horn/Memory Insight (rich synthesis)
        const richExtra = [];
        if (causalDetail) richExtra.push(causalDetail.text);
        if (hornBridge && richExtra.length < 1) richExtra.push(hornBridge.text);
        if (memoryLink) richExtra.push(memoryLink.text);
        makeCandidate('deep_woven_branch', [...ackClauses, ...pTexts, ...richExtra], {
          priorityTier: 2,
          usedList: [...remembered, ...primary.slice(0, 2)],
          rewriteReason: hasException ? 'exception_discovered' : null,
        });

        // Branch B: Primary + Horn derivation highlight
        if (hornBridge) {
          makeCandidate('horn_linked_branch', [...ackClauses, pTexts[0], hornBridge.text, memoryLink?.text || ''], {
            priorityTier: 2,
            usedList: [...remembered, ...primary.slice(0, 1)],
            rewriteReason: hasException ? 'exception_discovered' : null,
          });
        }

        // Branch C: Crisp 2-sentence direct factual answer (preferred for narrow slot questions like creator/year)
        makeCandidate('crisp_direct_branch', [...ackClauses, ...pTexts], {
          isConcise: true,
          priorityTier: 1,
          usedList: [...remembered, ...primary.slice(0, 2)],
          rewriteReason: hasException ? 'exception_discovered' : null,
        });
      }
    } else if (missing.length) {
      const missText = `I don't have a verified record for ${missing.map((f) => attrFirst(f, 'attr').replaceAll('_', ' ')).join(' or ')} on ${missing.map((f) => attrFirst(f, 'entity')).join(', ')}`;
      const fallbackPivot = causalDetail
        ? `What is documented is that ${causalDetail.text.charAt(0).toLowerCase() + causalDetail.text.slice(1)}`
        : (hornBridge ? hornBridge.text : '');
      makeCandidate('honest_partial_pivot', [...ackClauses, missText, fallbackPivot], {
        priorityTier: 3,
        usedList: [...remembered, ...missing],
        rewriteReason: 'missing_attribute_pivot',
      });
    } else if (!(qKind === 'open_remark' || isGreetTurn)) {
      // Calibrated abstention: never dump unrelated culture leads (e.g. "The Iliad") on an unanswered concrete question
      makeCandidate('honest_unanswered_question', [
        ...ackClauses,
        "I don't have verified facts in my SOP circuits to answer that accurately yet — you can teach me the rules or facts directly in chat, or try another question",
      ], {
        priorityTier: 3,
        usedList: [...remembered],
      });
    } else {
      // Open-ended remark / casual greeting / preference or name disclosure
      const openParts = [...ackClauses];
      if (isGreetTurn && !openParts.length && !openCultureLead) {
        // Bare greeting: the text comes from the DATA patterns (@d.greet.* in
        // knowledge/rules/discourse/patterns.sop) through the realizer's store — the same
        // source decision-table renders from. Only the last-resort fallback lives in code.
        const hasName = Boolean(session.userName);
        // Deterministic rotation over the data patterns' pool for this condition — the
        // strategy composes the reply itself, so the realizer never records the id in the
        // session; rotating by turn index keeps consecutive greets different without rng.
        const greetPool = (ctx?.realizer?.patterns?.get('greet') || [])
          .filter((p) => p.when === (hasName ? 'has_name' : 'no_name'));
        const greetFallbackPool = (ctx?.realizer?.patterns?.get('greet') || []).filter((p) => !p.when);
        const greetPat = greetPool.length ? greetPool[(session.history?.length || 0) % greetPool.length]
          : (greetFallbackPool.length ? greetFallbackPool[(session.history?.length || 0) % greetFallbackPool.length] : null);
        const tpl = greetPat?.text || 'Hi! Great to chat with you.';
        openParts.push(tpl.replace('{user_prefix}', hasName ? ` ${session.userName}` : ''));
        // Compose beyond the pattern: a greet that names something ("Hello, I just saw a
        // penguin") latches onto it, and a greet mid-conversation continues the current
        // topic — explore.serendipity picks the interest-weighted, non-repeated fact and
        // the serendipity_hook data pattern wraps it. A bare greet on a fresh session stays
        // a clean greet (a random fact there is the 'clishee' failure class, not a feature).
        opExploreSerendipity({ circuit: base, ctx, wave: 4 });
        const ser = base.byType('solve.finding').filter((f) => attrFirst(f, 'kind') === 'serendipity');
        if (ser.length) {
          const hookPool = ctx?.realizer?.patterns?.get('serendipity_hook') || [];
          const hook = hookPool.length ? hookPool[(session.history?.length || 0) % hookPool.length] : null;
          const factText = attrFirst(ser[0], 'text', '');
          openParts.push((hook?.text || '{fact}').replace('{fact}', factText));
        }
      } else {
        // A greet that carries content ("Hello, I just saw a penguin") still GREETS first:
        // the pattern leads, the contextual lead facts follow.
        if (isGreetTurn && !openParts.length) {
          const hasName2 = Boolean(session.userName);
          const pool2 = (ctx?.realizer?.patterns?.get('greet') || [])
            .filter((p) => p.when === (hasName2 ? 'has_name' : 'no_name'));
          const gp2 = pool2.length ? pool2[(session.history?.length || 0) % pool2.length] : null;
          openParts.push((gp2?.text || 'Hi! Great to chat with you.').replace('{user_prefix}', hasName2 ? ` ${session.userName}` : ''));
        }
        if (openCultureLead) {
          openParts.push(openCultureLead.f1);
          if (openCultureLead.f2) openParts.push(openCultureLead.f2);
        }
        if (hornBridge) openParts.push(hornBridge.text);
        if (memoryLink && !openParts.some((p) => p.includes(memoryLink.entity))) openParts.push(memoryLink.text);
        if (openParts.length === 1 && ackClauses.length && !openCultureLead) {
          openParts.push("What would you like to explore, calculate, or talk about today?");
        } else if (!openParts.length) {
          openParts.push(session.focus?.[0]
            ? `I'm listening — want to continue exploring ${session.focus[0]} or switch to a new question, math, or logic puzzle?`
            : "I'm listening — ask me a question, give me a math/logic puzzle, or teach me something new!");
        }
      }
      makeCandidate('open_cultural_weave', openParts, {
        priorityTier: 2,
        usedList: [...remembered],
        allowRepeatPrimary: isGreetTurn,
      });
    }

    // Constraint filtering & Stratified Lexicographic ranking [session, user, policy, default]
    const recentLeads = new Set(session.usedOpeners || []);
    const isNarrowFactQuery = ['creator', 'era_or_year', 'capital', 'neighbour', 'landlocked', 'size_or_area', 'day_or_orbit'].includes(
      attrFirst(base.byType('turn.question')[0], 'attr', ''),
    );

    candidates.sort((a, b) => {
      const score = (c) => {
        const sSession = (unknowns.length && c.replyText.includes("don't have") ? 10 : 0) + c.priorityTier;
        // A bare greeting (nothing remembered to ack, nothing to weave) must be answered with
        // the greeting pattern, not a clarify/woven branch — prefer the open candidate there.
        const bareGreet = isGreetTurn && !ackClauses.length;
        const sUser = isNarrowFactQuery
          ? (c.sentCount <= 2 ? 20 : 12)
          : bareGreet
            ? (c.modeName === 'open_cultural_weave' ? 20 : 10)
            : (c.modeName === 'horn_linked_branch' || c.modeName === 'deep_woven_branch' ? 20 : 10);
        const lead = leadSignature(c.replyText);
        const sPolicy = (recentLeads.has(lead) ? -15 : 15) + (c.sentCount <= 3 ? 10 : -5);
        const sDefault = 20 - Math.abs(c.sentCount - (isNarrowFactQuery ? 2 : 3)) * 3;
        return [sSession, sUser, sPolicy, sDefault];
      };
      const va = score(a);
      const vb = score(b);
      for (let i = 0; i < va.length; i++) {
        if (vb[i] !== va[i]) return vb[i] - va[i];
      }
      return 0;
    });

    const winner = candidates[0] || {
      circuit: base.withOverlay([base.makeWire('reply1', 'chat.reply', { text: "I've shared what I had on that angle — what new topic, puzzle, or question would you like to try next?" }, { text: 'string' })]),
      modeName: 'fallback',
      replyText: "I've shared what I had on that angle — what new topic, puzzle, or question would you like to try next?",
      usedList: [],
    };

    session.usedOpeners = [leadSignature(winner.replyText), ...(session.usedOpeners || [])].slice(0, 4);
    if (causalDetail) {
      session.said = session.said || [];
      session.said.push({ entity: causalDetail.entity, key: causalDetail.attr, val: causalDetail.val });
    }
    if (hornBridge) {
      session.said = session.said || [];
      session.said.push({ entity: hornBridge.entity, key: 'horn', val: hornBridge.text });
    }
    recordSessionTurn(session, text, winner.replyText, winner.circuit, winner.usedList);

    const detectedEntities = [...new Set(base.byType('turn.entity').map((e) => attrFirst(e, 'name')).filter(Boolean))];
    return {
      circuit: winner.circuit,
      waves: 5,
      meta: {
        strategy: 'guided-synthesis',
        branch: winner.modeName,
        qKind,
        entities: detectedEntities,
        candidatesExplored: candidates.length,
        entailedCount: hornRes.verification.verifiedCount,
        skippedHubs: subgraph.skippedHubs,
      },
    };
  }
}
