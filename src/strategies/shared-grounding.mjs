import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';
import { readFileSync } from 'node:fs';
import {
  opInterpretEmitClaims,
  opInterpretEmitQuestion,
  opInterpretMarkAssimilated,
  opInterpretResolveClauses,
  opLexBind,
} from '../rewriters/assimilate.mjs';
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
 * Uniform turn-level NLU grounding (zero regexes) shared by all symbolic strategies
 * so strategy comparisons isolate reasoning/planning/selection rather than parsing differences.
 */
export function groundCircuit(circuit, ctx) {
  opLexBind({ circuit, args: {}, ctx, wave: 1 });
  opMemoryRecallContext({ circuit, args: {}, ctx, wave: 1 });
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
  return circuit;
}

/**
 * Two-Stage Graph Activator (from sop-kernel-v0.3):
 * Stage A spreads 1-hop from grounded turn entities + session focus/memory while skipping
 * high-degree hub tokens (> fanoutCap). Stage B pulls relevant cultural/topic bridges via FTS5.
 */
export function activateTwoStageSubgraph(circuit, catalog, session, { fanoutCap = 28 } = {}) {
  const turnEntities = circuit
    .byType('turn.entity')
    .filter((e) => attrFirst(e, 'known') === 'true')
    .map((e) => catalog.lookup(attrFirst(e, 'name')))
    .filter(Boolean);

  const focusEntities = (session.focus || [])
    .slice(0, 3)
    .map((n) => catalog.lookup(n))
    .filter(Boolean);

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
    const qText = [...turnEntities.map((e) => e.displayName), ...(session.memory?.likes || [])].join(' ');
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

  let solvedByUtility = circuit.byType('solve.finding').some((f) => attrFirst(f, 'kind') === 'direct_fact');
  if (!solvedByUtility) {
    opUtilitySolve({ circuit, ctx, wave: 3 });
    solvedByUtility = circuit.byType('solve.finding').some((f) => attrFirst(f, 'kind') === 'direct_fact');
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

    // Fallback to practical / TruthfulQA .sop shards if `why`, `how_works`, `ask_tips`, or `open_remark` yielded no findings
    const hasCoreFinding = circuit.byType('solve.finding').some((f) => !['remembered', 'missing_attribute', 'unknown_entity'].includes(attrFirst(f, 'kind')));
    const hasUnknownEnt = circuit.byType('turn.entity').some((e) => attrFirst(e, 'known') !== 'true' && attrFirst(e, 'proper_unknown') === 'true');
    if (!hasCoreFinding && !hasUnknownEnt && ['why', 'how_works', 'ask_tips', 'open_remark', 'ask_prop', 'ask_def'].includes(qKind)) {
      const kws = extractQueryKeywords(ctx.text, circuit);
      const qType = qKind === 'why' ? 'why' : (qKind === 'how_works' ? 'how' : (qKind === 'ask_tips' ? 'tips' : 'what'));
      const matches = ctx.catalog.matchPracticalQa({ tokens: kws, qType, limit: 1 });
      const top = matches[0];
      if (top && (qKind !== 'open_remark' || top.score >= 0.48)) {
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
  return qKind;
}

export function capFirst(s) {
  const clean = String(s ?? '').trim();
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : '';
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
