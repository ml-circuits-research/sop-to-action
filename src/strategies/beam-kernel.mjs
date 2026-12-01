import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';
import { SchemaValidator } from '../core/schema-validator.mjs';
import {
  activateTwoStageSubgraph,
  capFirst,
  endSentence,
  groundCircuit,
  recordSessionTurn,
  solvePrimaryFindings,
  stripDot,
} from './shared-grounding.mjs';

const BEAM_FILE = fileURLToPath(new URL('../../knowledge/rules/beam-kernel/refinements.sop', import.meta.url));
const KERNEL_SCHEMA = fileURLToPath(new URL('../../schemas/w.s2a.kernel.schema.sop', import.meta.url));

const CLICHE_OPENERS = new Set(['speaking of that,', 'here is a neat angle:', 'to connect a few dots:']);

function splitWords(text) {
  return String(text ?? '').trim().split(' ').filter(Boolean);
}

function getLeadPhrase(text) {
  return splitWords(text.toLowerCase()).slice(0, 3).join(' ');
}

function countSentences(text) {
  let cnt = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if ((ch === '.' || ch === '!' || ch === '?') && (i + 1 === text.length || text[i + 1] === ' ')) cnt += 1;
  }
  return cnt || 1;
}

function buildBeamCandidateText(style, ctxBundle) {
  const { qKind, session, primary, missing, unknowns, remembered, neighborFact, memoryBridge, focusTopic } = ctxBundle;
  const parts = [];

  if (remembered.length) {
    const nm = remembered.find((f) => attrFirst(f, 'attr') === 'name');
    const likes = remembered.filter((f) => attrFirst(f, 'attr') === 'likes').map((f) => attrFirst(f, 'val'));
    const uName = nm ? attrFirst(nm, 'val') : session.userName;
    if (likes.length) {
      parts.push(`Good to know${uName ? `, ${uName}` : ''} — I'll keep your interest in ${likes.join(' and ')} in mind.`);
    } else if (uName) {
      parts.push(`Nice to meet you, ${uName}.`);
    }
  }

  if (unknowns.length) {
    parts.push(endSentence(capFirst(unknowns.map((f) => attrFirst(f, 'text')).join('; '))));
    if (primary.length) {
      parts.push(endSentence(capFirst(attrFirst(primary[0], 'text'))));
    }
    return { text: parts.join(' '), usedFindings: [...remembered, ...unknowns, ...primary.slice(0, 1)] };
  }

  if (missing.length) {
    parts.push(endSentence(`To be honest, ${missing.map((f) => attrFirst(f, 'text')).join(' and ')}`));
  }

  const used = [...remembered, ...missing];
  const take = (arr, limit) => {
    const slice = arr.slice(0, limit);
    used.push(...slice);
    return slice.map((f) => endSentence(capFirst(attrFirst(f, 'text'))));
  };

  if (style === 'terse_factual' || style === 'terse_conversational') {
    if (primary.length) parts.push(...take(primary, 2));
    else if (qKind === 'greet' && !remembered.length) {
      parts.push(session.userName ? `Hi ${session.userName}! What shall we explore today?` : "Hi! What would you like to explore today — science, history, or something else?");
    } else if (neighborFact) {
      parts.push(endSentence(capFirst(neighborFact.text)));
      used.push(neighborFact.wireLike);
    }
  } else if (style === 'causal_deep' || style === 'comparative_bridge' || style === 'hypothetical_fork' || style === 'coherent_synthesis') {
    if (primary.length) parts.push(...take(primary, style === 'coherent_synthesis' ? 2 : 2));
    if (neighborFact && parts.length < 3) {
      parts.push(endSentence(capFirst(neighborFact.text)));
      used.push(neighborFact.wireLike);
    }
  } else if (style === 'exploratory_weaver') {
    if (primary.length) parts.push(...take(primary, 1));
    else if (qKind === 'greet' && !remembered.length) {
      parts.push(session.userName ? `Hello ${session.userName}! Ready whenever you are.` : "Hello! I'm ready — ask me about history, science, geography, or philosophy.");
    }
    if (memoryBridge) {
      parts.push(endSentence(`Connecting back to your interest in ${memoryBridge.topic}, ${memoryBridge.text.charAt(0).toLowerCase() + stripDot(memoryBridge.text).slice(1)}`));
      used.push(memoryBridge.wireLike);
    } else if (neighborFact && qKind !== 'greet') {
      parts.push(endSentence(capFirst(neighborFact.text)));
      used.push(neighborFact.wireLike);
    }
    if (focusTopic && qKind === 'open_remark') {
      parts.push(`What angle on ${focusTopic} are you most curious about?`);
    }
  }

  return { text: parts.filter(Boolean).join(' ').trim(), usedFindings: used.filter(Boolean) };
}

/**
 * Strategy 2: `beam-kernel` (adapted from sop-kernel-v0.3).
 * Uses Two-Stage Graph Spreading Activation (`fanoutCap`), SSA immutable `Circuit.withOverlay`
 * + `contentHash` Beam Search over `knowledge/rules/beam-kernel/refinements.sop`, `ConstraintVerifier` with
 * Lowering Completeness Guard, and stratified `LexicographicSelector` (`session > user > policy > default`).
 */
export class BeamKernelStrategy {
  constructor({ ruleFile = BEAM_FILE, beamWidth = 8, fanoutCap = 28 } = {}) {
    this.name = 'beam-kernel';
    this.beamWidth = beamWidth;
    this.fanoutCap = fanoutCap;
    this.rules = [];
    this.constraints = [];
    this.prefs = [];

    const wires = parseSop(readFileSync(ruleFile, 'utf8'));
    if (existsSync(KERNEL_SCHEMA)) {
      const check = new SchemaValidator([KERNEL_SCHEMA]).validate(wires, { strictUnknownTypes: true });
      if (!check.ok) throw new Error(`Invalid beam schema: ${JSON.stringify(check.violations.slice(0, 3))}`);
    }
    for (const w of wires) {
      if (w.type === 'beam.rule') {
        this.rules.push({
          id: w.id,
          name: attrFirst(w, 'name'),
          qKinds: attrValues(w, 'q_kind'),
          style: attrFirst(w, 'style'),
          moves: attrValues(w, 'moves'),
          maxSentences: Number(attrFirst(w, 'max_sentences', 3)),
          layer: attrFirst(w, 'layer', 'policy'),
          weight: Number(attrFirst(w, 'weight', 20)),
        });
      } else if (w.type === 'discourse.constraint') {
        this.constraints.push({ id: w.id, name: attrFirst(w, 'name'), kind: attrFirst(w, 'rule_kind') });
      } else if (w.type === 'pref.weight') {
        this.prefs.push({ name: attrFirst(w, 'name'), layer: attrFirst(w, 'layer'), metric: attrFirst(w, 'metric'), weight: Number(attrFirst(w, 'weight', 10)) });
      }
    }
  }

  async run(initialCircuit, ctx) {
    const { text, catalog, session } = ctx;
    const base = initialCircuit.fork();
    groundCircuit(base, ctx);

    // Stage 1: Two-Stage Graph Activation (hub-protected)
    const subgraph = activateTwoStageSubgraph(base, catalog, session, { fanoutCap: this.fanoutCap });
    const qKind = solvePrimaryFindings(base, ctx);

    // Emit abstract goal wire to enforce Lowering Completeness Guard
    const goalWire = base.makeWire('goal_main', 'plan.goal', { mode: qKind, status: 'solving' }, { mode: 'atom', status: 'atom' });
    base.addWire(goalWire, { viaOp: 'beam.emit_goal', wave: 4 });

    const findings = base.byType('solve.finding');
    const remembered = findings.filter((f) => attrFirst(f, 'kind') === 'remembered');
    const unknowns = findings.filter((f) => attrFirst(f, 'kind') === 'unknown_entity');
    const missing = findings.filter((f) => attrFirst(f, 'kind') === 'missing_attribute');
    const primary = findings.filter((f) => !['remembered', 'unknown_entity', 'missing_attribute', 'serendipity', 'memory_bridge'].includes(attrFirst(f, 'kind')));

    const saidSet = new Set((session.said || []).map((s) => `${s.entity}|${s.key}|${s.val}`));

    // Pick verified full-clause non-repeating graph neighbor insight from activated subgraph
    let neighborFact = null;
    for (const ent of [...subgraph.primaryEntities, ...subgraph.neighborEntities]) {
      for (const k of ['causal_fact', 'colour_why', 'about', 'detail_fact', 'lead_fact']) {
        const vals = catalog.getAttr(ent, k);
        if (!vals.length) continue;
        const val = vals[0];
        if (saidSet.has(`${ent.displayName}|${k}|${val}`)) continue;
        if (primary.some((p) => attrFirst(p, 'text', '').toLowerCase().includes(val.toLowerCase().slice(0, 24)))) continue;
        const factTxt = stripDot(val);
        neighborFact = {
          text: factTxt,
          wireLike: base.makeWire(base.nextId('nb'), 'solve.finding', {
            kind: 'graph_neighbor',
            entity: ent.displayName,
            attr: k,
            val,
            text: factTxt,
            source_shard: [...ent.shards][0] || 'activated',
            interest: '4.0',
          }, { kind: 'atom', entity: 'atom', attr: 'atom', val: 'string', text: 'string', source_shard: 'string', interest: 'atom' }),
        };
        break;
      }
      if (neighborFact) break;
    }

    let memoryBridge = null;
    for (const like of session.memory?.likes || []) {
      if (subgraph.primaryEntities.some((e) => e.key === like.toLowerCase())) continue;
      const likeEnt = catalog.lookup(like);
      if (!likeEnt) continue;
      const fact = catalog.getAttr(likeEnt, 'lead_fact')[0] || catalog.getAttr(likeEnt, 'about')[0] || catalog.getAttr(likeEnt, 'colour_why')[0];
      if (fact && !saidSet.has(`${likeEnt.displayName}|bridge|${fact}`)) {
        memoryBridge = {
          topic: likeEnt.displayName,
          text: stripDot(fact),
          wireLike: base.makeWire(base.nextId('mb'), 'solve.finding', {
            kind: 'memory_bridge',
            entity: likeEnt.displayName,
            other: like,
            attr: 'bridge',
            val: fact,
            text: stripDot(fact),
            source_shard: [...likeEnt.shards][0] || 'memory',
          }, { kind: 'atom', entity: 'atom', other: 'atom', attr: 'atom', val: 'string', text: 'string', source_shard: 'string' }),
        };
        break;
      }
    }

    // Stage 2: SSA Multi-Branch Beam Lowering (`withOverlay` + `contentHash` dedup)
    const matchingRules = this.rules.filter((r) => r.qKinds.includes(qKind));
    const candidateRules = matchingRules.length ? matchingRules : this.rules.filter((r) => r.qKinds.includes('open_remark'));

    const seenHashes = new Set();
    const candidates = [];

    for (const rule of candidateRules.slice(0, this.beamWidth)) {
      const built = buildBeamCandidateText(rule.style, {
        qKind,
        session,
        primary,
        missing,
        unknowns,
        remembered,
        neighborFact,
        memoryBridge,
        focusTopic: session.focus?.[0],
      });
      if (!built.text) continue;

      const replyWire = base.makeWire('reply1', 'chat.reply', { text: built.text }, { text: 'string' });
      const moveWire = base.makeWire('dm_beam', 'discourse.move', {
        order: '1',
        move: rule.style,
        topic: session.focus?.[0] || 'general',
      }, { order: 'atom', move: 'atom', topic: 'atom' });
      const readyGoal = base.makeWire('pg1', 'plan.goal', { mode: qKind, status: 'ready' }, { mode: 'atom', status: 'atom' });

      const candCircuit = base.withOverlay(
        [moveWire, replyWire, readyGoal],
        ['goal_main'],
        { wave: 5, phase: 'beam_lower', rule: rule.name, style: rule.style, skippedHubs: subgraph.skippedHubs },
        { viaOp: 'beam.lower', wave: 5 },
      );

      const h = candCircuit.contentHash();
      if (seenHashes.has(h)) continue;
      seenHashes.add(h);

      candidates.push({ circuit: candCircuit, rule, built, hash: h });
    }

    // Stage 3: ConstraintVerifier (hard invariants + Lowering Completeness Guard)
    const recentLeads = new Set(session.usedOpeners || []);
    const verified = candidates.filter(({ circuit, built }) => {
      if (circuit.activeByType('plan.goal').some((g) => attrFirst(g, 'status') !== 'ready')) return false;
      const lead = getLeadPhrase(built.text);
      if (CLICHE_OPENERS.has(lead)) return false;
      const ungroundedUnknown = unknowns.length > 0 && !built.text.toLowerCase().includes("don't have");
      if (ungroundedUnknown) return false;
      return Boolean(built.text.length);
    });

    const pool = verified.length ? verified : candidates;

    // Stage 4: Stratified LexicographicSelector [session, user, policy, default, -redundancy]
    pool.sort((a, b) => {
      const vec = (cand) => {
        const txt = cand.built.text;
        const sentCount = countSentences(txt);
        const sessionScore = (remembered.length && txt.toLowerCase().includes('interest') ? 2 : 0)
          + (unknowns.length && txt.toLowerCase().includes("don't have") ? 2 : 0)
          + (cand.rule.layer === 'session' ? cand.rule.weight : 0);
        const userScore = (cand.rule.style === 'causal_deep' || cand.rule.style === 'comparative_bridge' ? 20 : 10)
          + Math.min(20, cand.built.usedFindings.length * 5)
          + (cand.rule.layer === 'user' ? cand.rule.weight : 0);
        const lead = getLeadPhrase(txt);
        const policyScore = (recentLeads.has(lead) ? -25 : 15)
          + (sentCount <= cand.rule.maxSentences ? 10 : -5)
          + (cand.rule.layer === 'policy' ? cand.rule.weight : 0);
        const defaultScore = cand.rule.weight - Math.abs(sentCount - 2) * 2;
        return [sessionScore, userScore, policyScore, defaultScore];
      };
      const va = vec(a);
      const vb = vec(b);
      for (let i = 0; i < va.length; i++) {
        if (vb[i] !== va[i]) return vb[i] - va[i];
      }
      return 0;
    });

    const winner = pool[0] || {
      circuit: base.withOverlay([base.makeWire('reply1', 'chat.reply', { text: "Tell me what topic you'd like to explore — history, science, or geography." }, { text: 'string' })], ['goal_main']),
      rule: { name: 'fallback' },
      built: { text: "Tell me what topic you'd like to explore — history, science, or geography.", usedFindings: [] },
    };

    session.usedOpeners = [getLeadPhrase(winner.built.text), ...(session.usedOpeners || [])].slice(0, 4);
    recordSessionTurn(session, text, winner.built.text, winner.circuit, winner.built.usedFindings);

    return {
      circuit: winner.circuit,
      waves: 5,
      meta: {
        strategy: 'beam-kernel',
        candidatesExplored: candidates.length,
        verifiedCount: verified.length,
        chosenRule: winner.rule.name,
        skippedHubs: subgraph.skippedHubs,
      },
    };
  }
}
