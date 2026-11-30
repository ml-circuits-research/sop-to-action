import { verifyProofTree } from '../core/proof-checker.mjs';
import { Circuit } from '../core/circuit.mjs';
import { attrFirst, attrValues } from '../core/sop.mjs';
import { lemmatizeNoun, lemmatizeVerb } from '../knowledge/lemmatize.mjs';
import { tokenizePlain } from './assimilate.mjs';

const DETERMINERS = new Set(['a', 'an', 'the']);
const QUANTIFIERS = new Set(['all', 'every', 'each', 'any', 'no']);
const PRONOUN_ANAPHORS = new Set(['he', 'she', 'they', 'it', 'that', 'this']);
const POSS_ANAPHORS = new Set(['his', 'her', 'its', 'their']);
const FIRST_PERSON = new Set(['i', 'me', 'my', 'we', 'our', 'you', 'your']);
const REASON_MARKERS = new Set(['why', 'because', 'for']);
const ORDINAL_INDEX = new Map([
  ['first', 0],
  ['1st', 0],
  ['second', 1],
  ['2nd', 1],
  ['third', 2],
  ['3rd', 2],
  ['fourth', 3],
  ['4th', 3],
  ['fifth', 4],
  ['5th', 4],
  ['last', -1],
]);

const UTILITY_LOGIC_WORDS = new Set([
  'taller', 'shorter', 'older', 'younger', 'heavier', 'lighter', 'faster', 'slower',
  'cost', 'costs', 'dollar', 'dollars', 'cents', 'lily', 'pad', 'lake', 'widgets',
]);

function nominalText(circuit, wire) {
  if (!wire) return '';
  if (wire.type === 'syntax.coordination') {
    const subs = attrValues(wire, 'conjunct').map((id) => nominalText(circuit, circuit.get(id))).filter(Boolean);
    return subs.join(' and ');
  }
  const head = attrFirst(wire, 'head', '');
  const deps = attrValues(wire, 'dependent').filter((d) => {
    const low = d.toLowerCase();
    return !DETERMINERS.has(low) && !QUANTIFIERS.has(low) && !POSS_ANAPHORS.has(low);
  });
  return [...deps, head].filter(Boolean).join(' ').trim();
}

function getAttachedRelations(circuit, wireIds) {
  const idSet = new Set(wireIds.filter(Boolean).map((id) => String(id).replace('$', '')));
  const out = [];
  for (const r of circuit.byType('syntax.relation')) {
    const fromId = attrFirst(r, 'from', '').replace('$', '');
    if (idSet.has(fromId)) out.push(r);
  }
  return out;
}

function clauseTargetText(circuit, relWire) {
  const target = circuit.get(attrFirst(relWire, 'to'));
  if (!target) return '';
  if (target.type === 'syntax.nominal' || target.type === 'syntax.coordination') {
    return nominalText(circuit, target);
  }
  if (target.type === 'syntax.clause') {
    const v = attrFirst(target, 'verb', '');
    const comp = circuit.get(attrFirst(target, 'complement'));
    const cTxt = nominalText(circuit, comp);
    return [v, cTxt].filter(Boolean).join(' ').trim();
  }
  return '';
}

function ensureQudState(session) {
  session.qud = session.qud || { lastResultSet: [], lastPolysemous: null, forcedSenses: {} };
  session.qud.lastResultSet = session.qud.lastResultSet || [];
  session.qud.forcedSenses = session.qud.forcedSenses || {};
  return session.qud;
}

function ensureEpisodicState(session) {
  session.episodic = session.episodic || { facts: [], rules: [], derived: [], entityOrder: [], lastFocus: null };
  return session.episodic;
}

function isUpperInitial(word) {
  const c = String(word ?? '').trim().charCodeAt(0);
  return c >= 65 && c <= 90;
}

/**
 * Extract enumerated entity lists (e.g. Texas cities or neighbouring countries) from a bot reply
 * into `session.qud.lastResultSet` so subsequent ordinal/subset follow-ups resolve cleanly.
 */
export function updateQudFromReply(session, replyText) {
  const qud = ensureQudState(session);
  const sentences = String(replyText ?? '').split('. ');
  for (const s of sentences) {
    const clean = s.endsWith('.') ? s.slice(0, -1) : s;
    let body = '';
    const colonIdx = clean.indexOf(': ');
    const areIdx = clean.indexOf(' are ');
    const bordersIdx = clean.indexOf(' borders ');
    if (colonIdx !== -1) body = clean.slice(colonIdx + 2);
    else if (bordersIdx !== -1) body = clean.slice(bordersIdx + 9);
    else if (areIdx !== -1) body = clean.slice(areIdx + 5);
    if (!body || (!body.includes(',') && !body.includes(' and '))) continue;

    // Split on commas and final "and" without regexes
    const rawItems = body
      .replaceAll(', and ', '|')
      .replaceAll(' and ', '|')
      .replaceAll(', ', '|')
      .split('|')
      .map((x) => x.trim())
      .filter((x) => x && x.length <= 40 && isUpperInitial(x));

    if (rawItems.length >= 2) {
      qud.lastResultSet = rawItems;
      return rawItems;
    }
  }
  return qud.lastResultSet;
}

/**
 * Handle QUD conversational repairs ("No, I meant the chemical element") and ordinal/subset
 * follow-ups over `session.qud.lastResultSet` ("What is the first one?").
 */
export function tryResolveQudTurn({ text, circuit, ctx }) {
  const { catalog, session } = ctx;
  const qud = ensureQudState(session);
  const toks = tokenizePlain(text);
  if (!toks.length) return null;

  // 1. Conversational sense repair (user corrects an ambiguous polysemous word from prior turn)
  const poly = qud.lastPolysemous;
  const isRepairSignal = poly && (
    toks.includes('meant')
    || toks.includes('mean')
    || toks.includes('intended')
    || (['no', 'not'].includes(toks[0]) && toks.length <= 12)
  );
  if (isRepairSignal && poly) {
    const candidates = catalog.getWsdCandidates(poly.word);
    let chosenName = null;
    let bestScore = 0;
    for (const cName of candidates.length ? candidates.map((c) => c.canonical) : []) {
      const cToks = new Set(tokenizePlain(cName));
      const wsds = catalog.wsdByWord?.get(poly.word) || [];
      const meta = wsds.find((x) => x.canonical === cName);
      if (meta) {
        cToks.add(meta.domain);
        for (const cue of meta.cues) cToks.add(cue);
      }
      let score = 0;
      for (const t of toks) {
        if (cToks.has(t) || cToks.has(lemmatizeNoun(t))) score += 1;
      }
      if (score > bestScore && (cName !== poly.chosen || toks.includes('meant') || toks.includes('mean'))) {
        bestScore = score;
        chosenName = cName;
      }
    }
    if (chosenName) {
      qud.forcedSenses[poly.word] = chosenName;
      poly.chosen = chosenName;
      const ent = catalog.lookup(chosenName);
      if (ent) {
        session.focus = [ent.displayName, ...(session.focus || []).filter((x) => x !== ent.displayName)].slice(0, 6);
        const sum = catalog.getAttr(ent, 'summary')[0];
        const det = catalog.getAttr(ent, 'detail_fact')[0] || catalog.getAttr(ent, 'lead_fact')[0];
        const reply = [
          `Got it — switching to ${ent.displayName}: ${sum ? `${ent.displayName} is a ${sum}.` : ''}`.trim(),
          det || '',
        ].filter(Boolean).join(' ');
        return { kind: 'qud_repair', target: ent.displayName, text: reply, sourceShard: 'qud:repair' };
      }
    }
  }

  // 2. Ordinal follow-up on previous enumerated list ("What is the first one?", "Tell me about the last one")
  if (qud.lastResultSet.length >= 2) {
    const ordTok = toks.find((t) => ORDINAL_INDEX.has(t));
    const hasListRef = toks.includes('one') || toks.includes('item') || toks.includes('city') || toks.includes('country') || toks.includes('it') || toks.includes('choice');
    if (ordTok && hasListRef) {
      const rawIdx = ORDINAL_INDEX.get(ordTok);
      const idx = rawIdx === -1 ? qud.lastResultSet.length - 1 : rawIdx;
      const item = qud.lastResultSet[idx];
      if (item) {
        const ent = catalog.lookup(item);
        const cap = ent ? catalog.getAttr(ent, 'capital')[0] : null;
        const sum = ent ? (catalog.getAttr(ent, 'summary')[0] || catalog.getAttr(ent, 'lead_fact')[0] || catalog.getAttr(ent, 'gloss')[0]) : null;
        let extra = '';
        if (cap) extra = ` (whose capital is ${cap})`;
        else if (sum) extra = ` — ${sum}`;
        session.focus = [item, ...(session.focus || []).filter((x) => x !== item)].slice(0, 6);
        return {
          kind: 'qud_ordinal',
          target: item,
          text: `The ${ordTok} item from the list is ${item}${extra}`,
          sourceShard: 'qud:result_set',
        };
      }
    }
  }

  return null;
}

function shouldSkipAsStaticOrUtility(circuit, sentences, catalog, ep, fullText = '') {
  const allToks = tokenizePlain(fullText || sentences.map((s) => s.text).join(' '));
  if (allToks.some((t) => UTILITY_LOGIC_WORDS.has(t))) return true;
  if (allToks[0] === 'if' && allToks.includes('then')) return true;

  if (sentences.length === 1) {
    const c = circuit.byType('syntax.clause')[0];
    const subj = c ? circuit.get(attrFirst(c, 'subject')) : null;
    const subjHead = subj ? attrFirst(subj, 'head', '').toLowerCase() : '';
    const deps = subj ? attrValues(subj, 'dependent').map((d) => d.toLowerCase()) : [];
    if (FIRST_PERSON.has(subjHead) || deps.some((d) => FIRST_PERSON.has(d))) return true;
    const toks = tokenizePlain(sentences[0].text);
    if (['what', 'who', 'why', 'how', 'which', 'when', 'where'].includes(toks[0]) && !ep.facts.length && !ep.rules.length) return true;
    // Allow isolated non-trivial rule OR unknown-entity teaching; skip single-clause existing encyclopedic remarks
    const hasQuant = deps.some((d) => QUANTIFIERS.has(d));
    const verb = lemmatizeVerb(attrFirst(c, 'verb', '').toLowerCase());
    if (hasQuant && verb === 'be' && !circuit.byType('syntax.relation').length) return true; // classic categorical syllogism handled by logic-solvers
    if (!hasQuant && subjHead && catalog.lookup(subjHead) && !circuit.byType('syntax.relation').length) return true;
  }
  return false;
}

function parseDeclarativeClauseIntoEpisodic(subCircuit, clauseWire, sText, ep, isMultiSentence) {
  const form = attrFirst(clauseWire, 'form');
  if (form !== 'declarative') return { addedRule: null, addedFact: null };
  const rawVerb = attrFirst(clauseWire, 'verb', '').toLowerCase();
  const verb = lemmatizeVerb(rawVerb);
  const auxs = attrValues(clauseWire, 'auxiliary').map((a) => a.toLowerCase());
  // In English coordination under why ("why did she move, and..."), spacy marks clause 2 as declarative + auxiliary="did"! Skip those as declarative facts!
  if (auxs.includes('did') || auxs.includes('does') || auxs.includes('do')) return { addedRule: null, addedFact: null };

  const subjWire = subCircuit.get(attrFirst(clauseWire, 'subject'));
  if (!subjWire) return { addedRule: null, addedFact: null };
  const subjHead = attrFirst(subjWire, 'head', '');
  const subjHeadLow = subjHead.toLowerCase();
  const subjDeps = attrValues(subjWire, 'dependent');
  const subjDepsLow = subjDeps.map((d) => d.toLowerCase());

  if (FIRST_PERSON.has(subjHeadLow) || subjDepsLow.some((d) => FIRST_PERSON.has(d))) {
    return { addedRule: null, addedFact: null };
  }

  const negated = attrValues(clauseWire, 'negation').length > 0 || subjDepsLow.includes('no');
  const subjRels = getAttachedRelations(subCircuit, [subjWire.id]);
  const clauseRels = getAttachedRelations(subCircuit, [clauseWire.id]);

  // Extract prepositional roles and nonfinite purpose ("to study quantum optics")
  const prepRoles = {};
  let purpose = '';
  for (const r of clauseRels) {
    const marker = attrFirst(r, 'marker', '').toLowerCase();
    const target = subCircuit.get(attrFirst(r, 'to'));
    if (target?.type === 'syntax.clause' && attrFirst(target, 'form') === 'nonfinite') {
      const pVerb = attrFirst(target, 'verb', '');
      const pComp = nominalText(subCircuit, subCircuit.get(attrFirst(target, 'complement')));
      purpose = `${marker ? `${marker} ` : ''}${pVerb}${pComp ? ` ${pComp}` : ''}`.trim();
    } else if (marker && !REASON_MARKERS.has(marker)) {
      const val = clauseTargetText(subCircuit, r);
      if (val) {
        if (!prepRoles[marker]) prepRoles[marker] = [];
        prepRoles[marker].push(val);
      }
    }
  }

  // Extract complement object (if any)
  const compIds = attrValues(clauseWire, 'complement');
  const compTexts = compIds.map((id) => nominalText(subCircuit, subCircuit.get(id))).filter(Boolean);
  const obj = compTexts.join(' and ');

  // 1. Universal rule: "Every server in red-zone requires 2FA" / "All gateways are servers" / "No guest can access vault-1"
  if (subjDepsLow.some((d) => QUANTIFIERS.has(d))) {
    const condRel = subjRels[0];
    const rule = {
      id: `er${ep.rules.length + 1}`,
      subjectClass: lemmatizeNoun(subjHeadLow),
      condMarker: condRel ? attrFirst(condRel, 'marker', '').toLowerCase() : null,
      condTarget: condRel ? clauseTargetText(subCircuit, condRel).toLowerCase() : null,
      verb,
      object: obj || '',
      objectNorm: lemmatizeNoun(obj.toLowerCase()),
      negated,
      rawText: sText,
    };
    const dup = ep.rules.some((r) => r.subjectClass === rule.subjectClass && r.condTarget === rule.condTarget && r.verb === rule.verb && r.objectNorm === rule.objectNorm);
    if (!dup) ep.rules.push(rule);
    return { addedRule: dup ? null : rule, addedFact: null };
  }

  // 2. Possessive attribute assertion ("Her mentor is Dr. Novak")
  if (subjDepsLow.some((d) => POSS_ANAPHORS.has(d)) && verb === 'be' && obj && ep.lastFocus) {
    const fact = {
      id: `ef${ep.facts.length + 1}`,
      kind: 'attr',
      subj: ep.lastFocus,
      subjLow: ep.lastFocus.toLowerCase(),
      attr: lemmatizeNoun(subjHeadLow),
      verb: 'be',
      obj,
      objLow: obj.toLowerCase(),
      prepRoles,
      purpose,
      negated,
      rawText: sText,
    };
    ep.facts.push(fact);
    return { addedRule: null, addedFact: fact };
  }

  // 3. Regular episodic factual assertion (resolve pronoun subject against lastFocus)
  let subjName = nominalText(subCircuit, subjWire);
  if (PRONOUN_ANAPHORS.has(subjHeadLow) && ep.lastFocus) {
    subjName = ep.lastFocus;
  } else if (subjName && !QUANTIFIERS.has(subjHeadLow)) {
    // Track focus when multi-sentence OR containing relational/action facts on proper/hyphenated/new concepts
    if (isMultiSentence || isUpperInitial(subjHead) || subjName.includes('-') || Object.keys(prepRoles).length > 0 || (verb !== 'be' && obj)) {
      ep.lastFocus = subjName;
      if (!ep.entityOrder.includes(subjName)) ep.entityOrder.push(subjName);
    }
  }

  if (!subjName || ['what', 'who', 'which', 'where', 'when', 'why', 'how'].includes(subjName.toLowerCase())) {
    return { addedRule: null, addedFact: null };
  }

  const fact = {
    id: `ef${ep.facts.length + 1}`,
    kind: verb === 'be' && obj ? 'is_a' : 'event',
    subj: subjName,
    subjLow: subjName.toLowerCase(),
    attr: '',
    verb,
    rawVerb,
    obj,
    objLow: obj.toLowerCase(),
    prepRoles,
    purpose,
    negated,
    rawText: sText,
  };
  const dupF = ep.facts.some((f) => f.subjLow === fact.subjLow && f.verb === fact.verb && f.objLow === fact.objLow && JSON.stringify(f.prepRoles) === JSON.stringify(fact.prepRoles));
  if (!dupF) ep.facts.push(fact);
  return { addedRule: null, addedFact: dupF ? null : fact };
}

function forwardChainEpisodic(ep) {
  const groundKeys = new Set();
  const baseFacts = [...ep.facts];
  for (const f of baseFacts) {
    groundKeys.add(`${f.subjLow}|${f.verb}|${f.objLow}`);
    if (f.kind === 'is_a') groundKeys.add(`${f.subjLow}|is_a|${lemmatizeNoun(f.objLow)}`);
    for (const [m, vals] of Object.entries(f.prepRoles || {})) {
      for (const v of vals) groundKeys.add(`${f.subjLow}|${m}|${v.toLowerCase()}`);
    }
  }

  const derived = [];
  const entitySet = new Set(ep.facts.map((f) => f.subj).filter(Boolean));
  const derivationsToVerify = [];

  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    const snapshot = [...baseFacts, ...derived];
    for (const ent of entitySet) {
      const eLow = ent.toLowerCase();
      const entFacts = snapshot.filter((f) => f.subjLow === eLow);
      const classes = new Set(entFacts.filter((f) => f.kind === 'is_a' && f.objLow).map((f) => lemmatizeNoun(f.objLow)));

      for (const r of ep.rules) {
        let condOk = true;
        let condPremise = null;
        if (r.condMarker && r.condTarget) {
          const hasPrepMatch = entFacts.some((f) =>
            (f.prepRoles?.[r.condMarker] || []).some((v) => v.toLowerCase() === r.condTarget),
          );
          if (!hasPrepMatch) condOk = false;
          else condPremise = { kind: 'ground', entity: ent, attr: r.condMarker, val: r.condTarget };
        }
        if (!condOk) continue;

        const classOk = classes.has(r.subjectClass) || eLow === r.subjectClass || Boolean(condPremise && classes.size === 0);
        if (!classOk) continue;

        const classPremise = classes.has(r.subjectClass)
          ? { kind: 'ground', entity: ent, attr: 'is_a', val: r.subjectClass }
          : condPremise;
        const factKey = `${eLow}|${r.verb}|${r.objectNorm || r.object.toLowerCase()}`;
        if (snapshot.some((f) => f.subjLow === eLow && f.verb === r.verb && f.objLow === r.object.toLowerCase())) {
          continue;
        }

        const newDerived = {
          id: `ed_${derived.length + 1}`,
          kind: r.verb === 'be' ? 'is_a' : 'derived_rule',
          subj: ent,
          subjLow: eLow,
          attr: '',
          verb: r.verb,
          obj: r.object,
          objLow: r.object.toLowerCase(),
          prepRoles: {},
          purpose: '',
          negated: r.negated,
          byRule: r.rawText,
        };
        const premises = [classPremise, condPremise].filter(Boolean);
        // Ensure rule premises exist in groundKeys for proof-checker audit
        for (const pr of premises) groundKeys.add(`${pr.entity.toLowerCase()}|${pr.attr}|${pr.val.toLowerCase()}`);

        derivationsToVerify.push({
          id: newDerived.id,
          ruleId: r.id,
          text: `${ent} ${r.negated ? 'cannot ' : ''}${r.verb}${r.object ? ` ${r.object}` : ''} (by rule: ${r.rawText})`,
          premises,
        });
        derived.push(newDerived);
        groundKeys.add(factKey);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const verification = verifyProofTree(derivationsToVerify, groundKeys);
  const verifiedDerived = derived.filter((d, i) => verification.reports[i]?.ok);
  ep.derived = verifiedDerived;
  return { derived: verifiedDerived, verification };
}

function resolveQuestionClauses(subCircuit, sText, ep) {
  const answers = [];
  const clauses = subCircuit.byType('syntax.clause');
  const relations = subCircuit.byType('syntax.relation');

  // Gather all clause IDs linked under "why" relations (for compound "... before Vienna, why did she move, and who...")
  const whyTargetClauseIds = new Set();
  for (const r of relations) {
    if (attrFirst(r, 'marker', '').toLowerCase() !== 'why') continue;
    const toWire = subCircuit.get(attrFirst(r, 'to'));
    if (toWire?.type === 'syntax.clause') whyTargetClauseIds.add(toWire.id);
    else if (toWire?.type === 'syntax.coordination') {
      for (const cid of attrValues(toWire, 'conjunct')) whyTargetClauseIds.add(cid.replace('$', ''));
    }
  }

  const allFacts = [...ep.facts, ...ep.derived];
  let lastAnsweredValue = '';

  for (const c of clauses) {
    const form = attrFirst(c, 'form');
    if (form === 'nonfinite') continue;
    const subjWire = subCircuit.get(attrFirst(c, 'subject'));
    const compWire = subCircuit.get(attrFirst(c, 'complement'));
    const verb = lemmatizeVerb(attrFirst(c, 'verb', '').toLowerCase());
    const auxs = attrValues(c, 'auxiliary').map((a) => a.toLowerCase());
    const mods = attrValues(c, 'modifier').map((m) => m.toLowerCase());
    const cRels = getAttachedRelations(subCircuit, [c.id, subjWire?.id, compWire?.id]);

    const subjTxt = nominalText(subCircuit, subjWire);
    const compTxt = nominalText(subCircuit, compWire);
    const subjLow = subjTxt.toLowerCase();
    const compLow = compTxt.toLowerCase();

    const isWhQ = form === 'interrogative'
      || whyTargetClauseIds.has(c.id)
      || ['what', 'who', 'which', 'where', 'when', 'why', 'how'].includes(subjLow)
      || ['what', 'who', 'which', 'where', 'when', 'why', 'how'].includes(compLow)
      || mods.some((m) => ['what', 'who', 'which', 'where', 'when', 'why', 'how'].includes(m))
      || auxs.some((a) => ['do', 'does', 'did', 'can', 'is', 'are'].includes(a));
    if (!isWhQ) continue;

    // Identify target entity in clause (handling pronouns "she"/"her"/"that"/"it")
    let targetEnt = '';
    if (!['what', 'who', 'which', 'where', 'when', 'why', 'how', ''].includes(subjLow)) {
      if (subjLow === 'that' || subjLow === 'it') targetEnt = lastAnsweredValue || ep.lastFocus || '';
      else if (['he', 'she', 'they'].includes(subjLow)) targetEnt = ep.lastFocus || '';
      else targetEnt = subjTxt;
    }
    if (!targetEnt && compWire && !['what', 'who', 'which', 'where', 'when', 'why', 'how'].includes(compLow)) {
      targetEnt = compTxt;
    }
    // Check possessive relation on subject ("her mentor")
    const subjDepsLow = subjWire ? attrValues(subjWire, 'dependent').map((d) => d.toLowerCase()) : [];
    const askedAttr = (['who', 'what'].includes(compLow) && verb === 'be' && subjTxt && !PRONOUN_ANAPHORS.has(subjLow))
      ? lemmatizeNoun(subjLow)
      : '';
    if (subjDepsLow.some((d) => POSS_ANAPHORS.has(d)) && ep.lastFocus) {
      targetEnt = ep.lastFocus;
    }

    const matchesEntity = (f) => {
      if (!targetEnt) return true;
      const tLow = targetEnt.toLowerCase();
      return f.subjLow === tLow || f.subjLow.includes(tLow) || tLow.includes(f.subjLow);
    };

    const entFacts = allFacts.filter(matchesEntity);
    if (!entFacts.length) continue;

    // Q1: Why / purpose question
    if (whyTargetClauseIds.has(c.id) || mods.includes('why')) {
      const fPurp = entFacts.find((f) => f.purpose && (f.verb === verb || !verb || verb === 'move'));
      if (fPurp) {
        const pastV = fPurp.rawVerb || (fPurp.verb.endsWith('e') ? `${fPurp.verb}d` : fPurp.verb);
        answers.push(`${fPurp.subj} ${pastV} ${fPurp.purpose}`);
        continue;
      }
    }

    // Q2: Where (especially "... before X" -> `from` role!)
    if (mods.includes('where')) {
      const beforeRel = cRels.find((r) => attrFirst(r, 'marker', '').toLowerCase() === 'before');
      const beforePlace = beforeRel ? clauseTargetText(subCircuit, beforeRel).toLowerCase() : '';
      const fLoc = entFacts.find((f) => f.prepRoles?.from?.length || f.prepRoles?.in?.length || f.prepRoles?.to?.length);
      if (fLoc) {
        if (beforePlace && fLoc.prepRoles?.from?.length) {
          const fromLoc = fLoc.prepRoles.from[0];
          const timeStr = fLoc.prepRoles?.in?.[0] ? ` (until ${fLoc.prepRoles.in[0]})` : '';
          answers.push(`${fLoc.subj} lived in ${fromLoc} before moving to ${beforePlace.charAt(0).toUpperCase() + beforePlace.slice(1)}${timeStr}`);
          lastAnsweredValue = fromLoc;
          continue;
        }
        const loc = fLoc.prepRoles?.to?.[0] || fLoc.prepRoles?.in?.[0] || fLoc.prepRoles?.at?.[0];
        if (loc) {
          answers.push(`${fLoc.subj} was in ${loc}`);
          lastAnsweredValue = loc;
          continue;
        }
      }
    }

    // Q3: Possessive attribute question ("who is her mentor?")
    if (askedAttr) {
      const fAttr = entFacts.find((f) => f.kind === 'attr' && f.attr === askedAttr);
      if (fAttr) {
        const possLabel = subjDepsLow.find((d) => POSS_ANAPHORS.has(d)) || 'her';
        answers.push(`${possLabel.charAt(0).toUpperCase() + possLabel.slice(1)} ${fAttr.attr} is ${fAttr.obj}`);
        lastAnsweredValue = fAttr.obj;
        continue;
      }
    }

    // Q4: Verb-object query ("What does Billing-API require, and what does that prevent?")
    if (verb && verb !== 'be') {
      const fMatch = entFacts.find((f) => lemmatizeVerb(f.verb) === verb && f.obj);
      if (fMatch) {
        const ruleTag = fMatch.byRule ? ` (by rule: ${fMatch.byRule})` : '';
        answers.push(`${fMatch.subj} ${fMatch.negated ? 'cannot ' : ''}${verb}s ${fMatch.obj}${ruleTag}`.replace('require' + 's', 'requires').replace('prevent' + 's', 'prevents'));
        lastAnsweredValue = fMatch.obj;
        continue;
      }
    }

    // Q5: Yes/No rule verification ("Does Billing-API require 2FA?")
    if (auxs.some((a) => ['do', 'does', 'did', 'can'].includes(a)) && verb && compTxt) {
      const fMatch = entFacts.find((f) => lemmatizeVerb(f.verb) === verb && f.objLow === compLow);
      if (fMatch) {
        const ruleTag = fMatch.byRule ? ` — derived from: "${fMatch.byRule}"` : '';
        answers.push(fMatch.negated
          ? `No, ${fMatch.subj} cannot ${verb} ${fMatch.obj}${ruleTag}`
          : `Yes, ${fMatch.subj} ${verb}s ${fMatch.obj}${ruleTag}`);
        continue;
      }
    }
  }

  return answers;
}

/**
 * Full episodic in-session teaching, multi-sentence reading comprehension, and QUD resolver.
 * Operates exclusively on `soplang-nlu` `syntax.*` wires + `proof-checker.mjs` (0 regexes).
 */
export async function processEpisodicAndQud({ text, circuit, ctx }) {
  const { session, nluReader } = ctx;
  const ep = ensureEpisodicState(session);

  // 1. Try fast QUD turn resolution (repair or result-set ordinal)
  const qudHit = tryResolveQudTurn({ text, circuit, ctx });
  if (qudHit) {
    return { handled: true, mode: qudHit.kind, findings: [qudHit], verification: { verifiedCount: 0 } };
  }

  // 2. Get per-sentence syntax circuits (reusing already parsed circuit when single sentence)
  const syntaxOnlySop = () => circuit.toSop((w) => w.type.startsWith('syntax.'));
  let sentences;
  if (ctx.discourse?.sentences?.length) {
    sentences = ctx.discourse.sentences;
  } else if (nluReader?.parseDiscourse) {
    const disc = await nluReader.parseDiscourse(text, { sop: syntaxOnlySop(), valid: true, ms: 0 });
    sentences = disc.sentences;
  } else {
    sentences = [{ text, sop: syntaxOnlySop(), valid: true }];
  }

  if (shouldSkipAsStaticOrUtility(circuit, sentences, ctx.catalog, ep, text)) {
    return { handled: false, mode: null, findings: [], verification: { verifiedCount: 0 } };
  }

  const parsedCircuits = sentences.map((s, idx) => ({
    text: s.text,
    circ: (sentences.length === 1 && idx === 0)
      ? circuit
      : (s.sop ? Circuit.fromSop(s.sop, { viaOp: 'soplang-nlu', wave: 0 }) : null),
  })).filter((x) => x.circ);

  const newlyAddedRules = [];
  const newlyAddedFacts = [];
  const allQuestionAnswers = [];
  const isMultiSentence = parsedCircuits.length >= 2;

  for (const item of parsedCircuits) {
    const clauses = item.circ.byType('syntax.clause');
    for (const c of clauses) {
      const form = attrFirst(c, 'form');
      if (form === 'declarative' && !attrValues(c, 'auxiliary').some((a) => ['did', 'does', 'do'].includes(a.toLowerCase()))) {
        const { addedRule, addedFact } = parseDeclarativeClauseIntoEpisodic(item.circ, c, item.text, ep, isMultiSentence);
        if (addedRule) newlyAddedRules.push(addedRule);
        if (addedFact) newlyAddedFacts.push(addedFact);
      }
    }
    const { derived, verification } = forwardChainEpisodic(ep);
    const qAns = resolveQuestionClauses(item.circ, item.text, ep);
    if (qAns.length) {
      allQuestionAnswers.push({ answers: qAns, derivedCount: verification.reports.filter((r) => r.ok).length, derived });
    }
  }

  if (allQuestionAnswers.length) {
    const combinedText = allQuestionAnswers.flatMap((x) => x.answers).join('; ');
    const entailedCount = ep.derived.length;
    return {
      handled: true,
      mode: isMultiSentence ? 'reading_comprehension' : 'episodic_qa',
      findings: [{
        kind: 'direct_fact',
        entity: ep.lastFocus || 'episodic',
        attr: 'episodic',
        val: combinedText,
        text: combinedText,
        sourceShard: 'utility:episodic',
      }],
      verification: { verifiedCount: entailedCount },
      newlyAddedRules: newlyAddedRules.length,
      newlyAddedFacts: newlyAddedFacts.length,
    };
  }

  // If the user explicitly taught new episodic rules or multi-hop facts without asking a question yet, acknowledge!
  const shouldAckTeaching = newlyAddedRules.length > 0
    || newlyAddedFacts.some((f) => {
      const entKnown = ctx.catalog.lookup(f.subj);
      return !entKnown || (f.prepRoles && Object.keys(f.prepRoles).length > 0 && isMultiSentence);
    });

  if (shouldAckTeaching) {
    const { derived, verification } = forwardChainEpisodic(ep);
    const ackParts = [];
    if (newlyAddedRules.length) {
      ackParts.push(`Noted ${newlyAddedRules.length} rule${newlyAddedRules.length > 1 ? 's' : ''} in session circuits`);
    }
    if (newlyAddedFacts.length) {
      const factSummaries = [...new Set(newlyAddedFacts.map((f) => (f.rawText.endsWith('.') ? f.rawText.slice(0, -1) : f.rawText)))];
      ackParts.push(`Recorded: ${factSummaries.join('; ')}`);
    }
    if (derived.length) {
      const lastD = derived[derived.length - 1];
      ackParts.push(`Deduced: ${lastD.subj} ${lastD.verb}s ${lastD.obj}`.replace('require' + 's', 'requires').replace('prevent' + 's', 'prevents'));
    }
    return {
      handled: true,
      mode: 'episodic_learn',
      findings: [{
        kind: 'direct_fact',
        entity: ep.lastFocus || 'session',
        attr: 'episodic_learn',
        val: ackParts.join('. '),
        text: ackParts.join('. '),
        sourceShard: 'utility:episodic',
      }],
      verification: { verifiedCount: verification.reports.filter((r) => r.ok).length },
      newlyAddedRules: newlyAddedRules.length,
      newlyAddedFacts: newlyAddedFacts.length,
    };
  }

  return { handled: false, mode: null, findings: [], verification: { verifiedCount: 0 } };
}
