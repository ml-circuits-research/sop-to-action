import { attrFirst, attrValues } from '../core/sop.mjs';
import { Circuit } from '../core/circuit.mjs';
import { questionedUserName } from '../core/session-identity.mjs';
import { lemmatizeNoun, lemmatizeVerb, NON_ENTITY_NOUNS, PRONOUNS, STOP_WORDS, WH_WORDS } from '../knowledge/lemmatize.mjs';
import { maskQuotedSelfReferences, nameParts } from '../nlu/reader.mjs';

function cleanWord(w) {
  return String(w ?? '').trim();
}

function isUpperStart(str) {
  const ch = String(str ?? '').trim().charAt(0);
  if (!ch) return false;
  return ch !== ch.toLowerCase() && ch === ch.toUpperCase();
}

function isTokenChar(ch) {
  const c = ch.charCodeAt(0);
  if ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || ch === '_' || ch === '-') return true;
  return ch.toLowerCase() !== ch.toUpperCase();
}

/** Extract normalized lowercase tokens from any syntax string without regexes. */
export function tokenizePlain(str) {
  const s = String(str ?? '').trim().toLowerCase();
  const out = [];
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    if (isTokenChar(s[i])) cur += s[i];
    else if (cur) {
      out.push(cur);
      cur = '';
    }
  }
  if (cur) out.push(cur);
  return out;
}

/** Collect all surface word tokens present in syntax.* wires on the Blackboard circuit. */
export function collectCircuitTokens(circuit) {
  const tokens = new Set();
  for (const n of circuit.byType('syntax.nominal')) {
    for (const w of [attrFirst(n, 'head', ''), ...attrValues(n, 'dependent')]) {
      for (const t of tokenizePlain(w)) tokens.add(t);
    }
  }
  for (const c of circuit.byType('syntax.clause')) {
    for (const w of [
      attrFirst(c, 'verb', ''),
      ...attrValues(c, 'auxiliary'),
      ...attrValues(c, 'modifier'),
      ...attrValues(c, 'discourse'),
    ]) {
      for (const t of tokenizePlain(w)) tokens.add(t);
    }
  }
  for (const r of circuit.byType('syntax.relation')) {
    for (const m of attrValues(r, 'marker')) {
      for (const t of tokenizePlain(m)) tokens.add(t);
    }
  }
  return tokens;
}

function nominalPhraseInfo(circuit, wire) {
  if (!wire) return { heads: [], dependents: [], phrases: [], rawWords: [], nodeIds: [] };
  if (wire.type === 'syntax.coordination') {
    const sub = attrValues(wire, 'conjunct').map((id) => circuit.get(id)).filter(Boolean);
    const merged = { heads: [], dependents: [], phrases: [], rawWords: [], nodeIds: [wire.id] };
    for (const s of sub) {
      const info = nominalPhraseInfo(circuit, s);
      merged.heads.push(...info.heads);
      merged.dependents.push(...info.dependents);
      merged.phrases.push(...info.phrases);
      merged.rawWords.push(...info.rawWords);
      merged.nodeIds.push(...info.nodeIds);
    }
    return merged;
  }
  const head = attrFirst(wire, 'head', '');
  const deps = attrValues(wire, 'dependent');
  const contentDeps = deps.filter((d) => !STOP_WORDS.has(d.toLowerCase()) && !WH_WORDS.has(d.toLowerCase()));
  const fullPhrase = [...contentDeps, head].filter(Boolean).join(' ').trim();
  return {
    heads: head ? [head] : [],
    dependents: deps,
    phrases: fullPhrase ? [fullPhrase] : [],
    rawWords: [...deps, head].filter(Boolean),
    nodeIds: [wire.id],
  };
}

const NAME_PARTICLES = new Set(['al', 'bin', 'da', 'de', 'del', 'della', 'der', 'di', 'dos', 'du', 'la', 'le', 'van', 'von']);

function isFirstPersonSubject(circuit, clause) {
  const subject = circuit.get(attrFirst(clause, 'subject'));
  return subject?.type === 'syntax.nominal' && attrFirst(subject, 'head', '').toLowerCase() === 'i';
}

function isAssertedNameClause(circuit, clause, ancestors = []) {
  if (attrFirst(clause, 'form') !== 'declarative' || attrValues(clause, 'negation').length
      || ancestors.includes(clause.id)) return false;
  return circuit.byType('syntax.relation').filter((r) => attrFirst(r, 'to') === clause.id).every((r) => {
    if (attrFirst(r, 'marker', '').toLowerCase() !== 'that') return false;
    const source = attrFirst(r, 'from');
    // The two parsers can attach a reported clause to the speech verb or to its object.
    const governor = circuit.byType('syntax.clause').find((c) =>
      c.id === source || attrValues(c, 'complement').includes(source));
    return governor && isFirstPersonSubject(circuit, governor)
      && ['say', 'tell'].includes(lemmatizeVerb(attrFirst(governor, 'verb')))
      && isAssertedNameClause(circuit, governor, [...ancestors, clause.id]);
  });
}

function namePredicate(circuit, clause, catalog) {
  if (lemmatizeVerb(attrFirst(clause, 'verb')) !== 'be' || !isAssertedNameClause(circuit, clause)) return null;
  const subject = circuit.get(attrFirst(clause, 'subject'));
  const explicit = subject?.type === 'syntax.nominal' && attrFirst(subject, 'head', '').toLowerCase() === 'name'
    && attrValues(subject, 'dependent').some((d) => d.toLowerCase() === 'my');
  if (!explicit && !isFirstPersonSubject(circuit, clause)) return null;
  const complements = attrValues(clause, 'complement');
  const nominal = circuit.get(complements[0]);
  if (complements.length !== 1 || nominal?.type !== 'syntax.nominal') return null;
  const head = attrFirst(nominal, 'head', '');
  const name = [...attrValues(nominal, 'dependent'), head].join(' ').trim();
  const parts = nameParts(name);
  if (!parts.length || parts.some((part) => {
    const lower = part.toLowerCase();
    return PRONOUNS.has(lower) || (STOP_WORDS.has(lower) && !NAME_PARTICLES.has(lower));
  })) return null;
  if (explicit) return { name, nominal };
  if (!isUpperStart(parts[0]) || !isUpperStart(parts.at(-1))
      || parts.some((part) => !isUpperStart(part) && !NAME_PARTICLES.has(part))) return null;
  const existing = catalog.lookup(name.toLowerCase());
  return !existing || existing.types.has('k.people.person') ? { name, nominal } : null;
}

function sentencesForNameClaims(circuit, { text, discourse }) {
  const source = String(text ?? '');
  const unquoted = maskQuotedSelfReferences(source);
  if (!discourse) return [{ circuit, text: source, unquoted }];
  let offset = 0;
  const sentences = [];
  for (const sentence of discourse.sentences) {
    const start = source.indexOf(sentence.text, offset);
    const end = start + sentence.text.length;
    offset = end;
    if (!sentence.sop) continue;
    sentences.push({
      circuit: Circuit.fromSop(sentence.sop),
      text: sentence.text,
      unquoted: unquoted.slice(start, end),
    });
  }
  return sentences;
}

function collectClauseOrderedTokens(circuit, clauseWire) {
  const relations = circuit.byType('syntax.relation');
  const subjWire = circuit.get(attrFirst(clauseWire, 'subject'));
  const subjInfo = nominalPhraseInfo(circuit, subjWire);
  const compWires = attrValues(clauseWire, 'complement').map((id) => circuit.get(id)).filter(Boolean);
  const compInfos = compWires.map((w) => nominalPhraseInfo(circuit, w));

  const frontWords = [...attrValues(clauseWire, 'discourse'), ...attrValues(clauseWire, 'modifier')];
  const auxWords = attrValues(clauseWire, 'auxiliary');
  const verbWord = attrFirst(clauseWire, 'verb', '');
  const postWords = [];

  const isWhNominal = (info) => info.heads.some((h) => WH_WORDS.has(h.toLowerCase()));
  if (isWhNominal(subjInfo)) {
    frontWords.push(...subjInfo.rawWords);
  } else {
    postWords.push(...subjInfo.rawWords);
  }

  for (const ci of compInfos) {
    if (attrFirst(clauseWire, 'form') === 'interrogative' && isWhNominal(ci)) {
      frontWords.push(...ci.rawWords);
    } else {
      postWords.push(...ci.rawWords);
    }
  }

  const attachedNodeIds = new Set([
    clauseWire.id,
    ...subjInfo.nodeIds,
    ...compInfos.flatMap((ci) => ci.nodeIds),
  ]);

  const relWords = [];
  for (const r of relations) {
    const fromId = attrFirst(r, 'from', '').replace(/^\$/, '');
    if (!attachedNodeIds.has(fromId)) continue;
    relWords.push(...attrValues(r, 'marker'));
    const target = circuit.get(attrFirst(r, 'to'));
    if (target && target.type !== 'syntax.clause') {
      relWords.push(...nominalPhraseInfo(circuit, target).rawWords);
    }
  }

  const orderedRaw = [...frontWords, ...auxWords, verbWord, ...postWords, ...relWords].filter(Boolean);
  return orderedRaw.flatMap((w) => tokenizePlain(w));
}

function isPureActionEntity(ent) {
  if (!ent) return false;
  return ent.types.size === 1 && ent.types.has('k.actions.action');
}

function resolveEntityCandidate(rawWord, catalog, session, anaphorWords, { isProper = false, forceAnaphor = false, contextTokens = [] } = {}) {
  // A focused token can carry the punctuation of the clause it came from ("traian?"), which no
  // lexicon key or catalog name holds: strip the non-word edges before any lookup.
  rawWord = String(rawWord ?? '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  const lower = String(rawWord ?? '').trim().toLowerCase();
  if (!lower || STOP_WORDS.has(lower) || WH_WORDS.has(lower)) return null;
  const ch0 = lower.charCodeAt(0);
  if ((ch0 >= 48 && ch0 <= 57) || ch0 === 36) return null; // skip numeric / currency literals like 1.10, $1.00, 2026

  if (forceAnaphor || anaphorWords.has(lower) || PRONOUNS.has(lower)) {
    if (forceAnaphor || anaphorWords.has(lower)) {
      if (session.focus?.length) {
        return {
          canonical: session.focus[0],
          surface: rawWord,
          known: Boolean(catalog.lookup(session.focus[0])),
          fromFocus: true,
          properUnknown: false,
        };
      }
    }
    return null;
  }

  if (NON_ENTITY_NOUNS.has(lower) || NON_ENTITY_NOUNS.has(lemmatizeNoun(lower))) {
    return null;
  }

  // Contextual Word Sense Disambiguation (WSD) before unguided dictionary lookup
  const lemma = lemmatizeNoun(lower);
  const forcedSense = session.qud?.forcedSenses?.[lower] || session.qud?.forcedSenses?.[lemma] || null;
  const wsd = catalog.disambiguateWord?.(lower, contextTokens, forcedSense);
  if (wsd) {
    session.qud = session.qud || {};
    session.qud.lastPolysemous = {
      word: wsd.word,
      chosen: wsd.canonical || rawWord,
      domain: wsd.domain || null,
      candidates: wsd.candidates || [],
    };
    if (wsd.canonical) {
      const wsdEnt = catalog.lookup(wsd.canonical);
      if (wsdEnt) {
        return {
          canonical: wsdEnt.displayName,
          surface: rawWord,
          known: true,
          fromFocus: false,
          properUnknown: false,
          wsdSense: wsd.canonical,
        };
      }
    }
  }

  catalog.ensureWordLoaded(lower);
  const direct = catalog.lookup(lower);
  if (direct && !isPureActionEntity(direct)) {
    return {
      canonical: direct.displayName,
      surface: rawWord,
      known: true,
      fromFocus: false,
      properUnknown: false,
    };
  }
  const lemEnt = catalog.lookup(lemma);
  if (lemEnt && !isPureActionEntity(lemEnt)) {
    return {
      canonical: lemEnt.displayName,
      surface: rawWord,
      known: true,
      fromFocus: false,
      properUnknown: false,
    };
  }

  if (isProper && lower.length >= 3) {
    // A proper name the catalog does not hold word-for-word may still be a spelling or
    // cross-lingual variant of one it does ("Traian" for "Trajan"): resolve that BEFORE declaring
    // the entity unknown, so the knowledge behind the variant answers the turn.
    const variant = catalog.variantOf?.(lower);
    const variantEnt = variant ? catalog.lookup(variant) : null;
    if (variantEnt && !isPureActionEntity(variantEnt)) {
      return {
        canonical: variantEnt.displayName,
        surface: rawWord,
        known: true,
        fromFocus: false,
        properUnknown: false,
      };
    }
    return {
      canonical: lemma || lower,
      surface: rawWord,
      known: false,
      fromFocus: false,
      properUnknown: true,
    };
  }
  if (!isProper && lower.length >= 5 && !catalog.practicalByKw?.has(lower)) {
    // A lowercase word nobody in the store uses ("venuss", "traian") is a name as far as this turn
    // can tell: try the spelling/alias variant before abstaining. A word the knowledge does use is
    // ordinary vocabulary and is never remapped onto a nearby entity.
    if (catalog.countTokenFrequency(lower) === 0) {
      const variant = catalog.variantOf?.(lower);
      const variantEnt = variant ? catalog.lookup(variant) : null;
      if (variantEnt && !isPureActionEntity(variantEnt)) {
        return {
          canonical: variantEnt.displayName,
          surface: rawWord,
          known: true,
          fromFocus: false,
          properUnknown: false,
        };
      }
    }
    return {
      canonical: lemma || lower,
      surface: rawWord,
      known: false,
      fromFocus: false,
      properUnknown: true,
    };
  }
  return null;
}

/**
 * Step 1 (g_bind -> lex.bind): bind syntax.* wires against core.word lexical wires
 * from sop-knowledge-worlds + knowledge/knowledge/lexicon/cues.sop into lex.cue & turn.entity wires.
 * Zero regular expressions.
 */
export function opLexBind({ circuit, ctx, wave }) {
  const { catalog, session } = ctx;
  const clauses = circuit.byType('syntax.clause');
  const nominals = circuit.byType('syntax.nominal');

  for (const tok of collectCircuitTokens(circuit)) {
    catalog.ensureWordLoaded(tok);
  }
  for (const like of session.memory?.likes || []) {
    catalog.ensureWordLoaded(like);
  }

  const added = [];
  const seenCueKeys = new Set();
  const nominalTokenSet = new Set(
    nominals.flatMap((n) => [attrFirst(n, 'head', ''), ...attrValues(n, 'dependent')].flatMap((w) => tokenizePlain(w))),
  );
  const clauseVerbSet = new Set(clauses.map((c) => lemmatizeVerb(attrFirst(c, 'verb', '').toLowerCase())).filter(Boolean));

  const emitCuesForTokens = (tokens, clauseId = null) => {
    const maxN = catalog.maxLexicalNgram || 3;
    for (let i = 0; i < tokens.length; i++) {
      for (let len = 1; len <= maxN && i + len <= tokens.length; len++) {
        const phrase = tokens.slice(i, i + len).join(' ');
        const entries = catalog.lookupLexical(phrase);
        for (const e of entries) {
          // POS guard: "work"/"works" as a clause verb ("How does X work?") is mechanism, not the notable_work noun slot
          if (e.kind === 'slot' && e.value === 'notable_work' && !phrase.includes(' ') && clauseVerbSet.has(lemmatizeVerb(phrase)) && !nominalTokenSet.has(phrase)) {
            continue;
          }
          const dedup = `${e.kind}|${e.value}|${clauseId || ''}|${phrase}`;
          if (seenCueKeys.has(dedup)) continue;
          seenCueKeys.add(dedup);
          added.push(circuit.makeWire(circuit.nextId('lc'), 'lex.cue', {
            kind: e.kind,
            value: e.value,
            token: phrase,
            means: e.means,
            clause: clauseId ? `$${clauseId}` : undefined,
          }, { kind: 'atom', value: 'atom', token: 'string', means: 'atom', clause: 'ref' }));
        }
      }
    }
  };

  for (const c of clauses) {
    emitCuesForTokens(collectClauseOrderedTokens(circuit, c), c.id);
  }

  for (const n of nominals) {
    const toks = [...attrValues(n, 'dependent'), attrFirst(n, 'head', '')].flatMap((w) => tokenizePlain(w));
    emitCuesForTokens(toks, null);
  }
  emitCuesForTokens(tokenizePlain(ctx.text), null);
  const questionedName = questionedUserName(ctx.text, session);
  if (questionedName) {
    added.push(circuit.makeWire(circuit.nextId('lc'), 'lex.cue', {
      kind: 'intent', value: 'self_user', token: questionedName,
    }, { kind: 'atom', value: 'atom', token: 'string' }));
  }

  const anaphorWords = new Set();
  const cueEntitySkipWords = new Set();
  const keepTopicCues = new Set(['music', 'star', 'stars', 'guitar', 'coffee', 'ice']);
  for (const w of added) {
    if (w.type !== 'lex.cue') continue;
    const k = attrFirst(w, 'kind');
    const tok = attrFirst(w, 'token', '').toLowerCase();
    if (k === 'anaphor') anaphorWords.add(tok);
    else if ((k === 'slot' || k === 'intent') && !tok.includes(' ') && !keepTopicCues.has(tok)) {
      cueEntitySkipWords.add(tok);
    }
  }

  // Register entities from nominals, skipping user-name predicates ("my name is X" / "I am X") and dummy tag-question "it" ("isn't it?")
  const skipUserNames = new Set();
  const skipDummyItIds = new Set();
  const hasYouSubjectClause = clauses.some((cl) => nominalPhraseInfo(circuit, circuit.get(attrFirst(cl, 'subject'))).heads.some((h) => h.toLowerCase() === 'you'));
  for (const c of clauses) {
    const subjId = attrFirst(c, 'subject', '').replace('$', '');
    const subj = nominalPhraseInfo(circuit, circuit.get(subjId));
    const subjLower = subj.heads.map((h) => h.toLowerCase());
    const verb = lemmatizeVerb(attrFirst(c, 'verb', ''));
    const hasNeg = attrValues(c, 'negation').length > 0;
    const compIds = attrValues(c, 'complement');
    if (subjLower.includes('it') && verb === 'be' && ((hasNeg && !compIds.length) || hasYouSubjectClause)) {
      if (subjId) skipDummyItIds.add(subjId);
    }
    const predicate = namePredicate(circuit, c, catalog);
    if (predicate) skipUserNames.add(predicate.nominal.id);
  }

  const contextTokens = [...collectCircuitTokens(circuit), ...tokenizePlain(ctx.text)];
  const seenEntities = new Set();
  const seenWordGlosses = new Set();
  const entityOrder = [];
  const registerEntity = (raw, { role = 'topic', isProper = false, forceAnaphor = false } = {}) => {
    if (questionedName) return null;
    const resolved = resolveEntityCandidate(raw, catalog, session, anaphorWords, { isProper, forceAnaphor, contextTokens });
    if (!resolved) return null;
    const key = resolved.canonical.toLowerCase();
    if (resolved.known) {
      const entObj = catalog.lookup(resolved.canonical);
      const gloss = entObj && entObj.types.size === 1 && entObj.types.has('k.words.sense')
        ? catalog.getAttr(entObj, 'gloss')[0]
        : null;
      if (gloss) {
        if (seenWordGlosses.has(gloss)) return null;
        seenWordGlosses.add(gloss);
      }
    }
    if (!seenEntities.has(key)) {
      seenEntities.add(key);
      entityOrder.push(resolved);
      const effectiveRole = resolved.wsdSense ? 'primary_target' : role;
      added.push(circuit.makeWire(circuit.nextId('te'), 'turn.entity', {
        name: resolved.canonical,
        surface: resolved.surface,
        known: resolved.known ? 'true' : 'false',
        from_focus: resolved.fromFocus ? 'true' : 'false',
        proper_unknown: (!resolved.known && resolved.properUnknown) ? 'true' : 'false',
        role: effectiveRole,
      }, { name: 'atom', surface: 'string', known: 'boolean', from_focus: 'boolean', proper_unknown: 'boolean', role: 'atom' }));
    }
    return resolved;
  };

  // Pre-scan multi-word titles directly from raw text (e.g. "World War I", "Library of Alexandria", "blue whale") and mask their component tokens
  const maskedSpanCounts = new Map();
  const rawWords = String(ctx.text ?? '').replaceAll('?', ' ').replaceAll(',', ' ').replaceAll('.', ' ').split(' ').filter(Boolean);
  for (let i = 0; i < rawWords.length; i++) {
    for (let len = 4; len >= 2; len--) {
      if (i + len > rawWords.length) continue;
      const slice = rawWords.slice(i, i + len);
      const hasUpper = isUpperStart(slice[0]) || slice.some((w) => isUpperStart(w));
      const cand = slice.join(' ');
      if (!hasUpper && slice.every((w) => STOP_WORDS.has(w.toLowerCase()))) continue;
      const hit = catalog.lookup(cand);
      if (hit && (!hit.types.has('k.words.sense') || hasUpper)) {
        const res = registerEntity(cand, { isProper: hasUpper });
        if (res?.known) {
          for (const tok of slice.map((w) => w.toLowerCase())) {
            maskedSpanCounts.set(tok, (maskedSpanCounts.get(tok) || 0) + 1);
          }
          i += len - 1;
          break;
        }
      }
    }
  }
  const consumeMasked = (tok) => {
    const k = String(tok ?? '').toLowerCase();
    const cur = maskedSpanCounts.get(k) || 0;
    if (cur <= 0) return false;
    maskedSpanCounts.set(k, cur - 1);
    return true;
  };

  for (const n of nominals) {
    if (skipDummyItIds.has(n.id)) continue;
    const head = cleanWord(attrFirst(n, 'head', ''));
    if (!head || skipUserNames.has(n.id)) continue;
    const deps = attrValues(n, 'dependent');
    const depsLower = deps.map((d) => d.toLowerCase());
    const nonStopDeps = deps.filter((d) => !STOP_WORDS.has(d.toLowerCase()) && !WH_WORDS.has(d.toLowerCase()));

    if (depsLower.some((d) => anaphorWords.has(d)) && (NON_ENTITY_NOUNS.has(lemmatizeNoun(head)) || cueEntitySkipWords.has(head.toLowerCase()))) {
      registerEntity(head, { forceAnaphor: true });
      continue;
    }
    if (cueEntitySkipWords.has(head.toLowerCase()) && !isUpperStart(head)) continue;

    let matchedPhrase = false;
    if (nonStopDeps.length) {
      const phrase = [...nonStopDeps, head].join(' ');
      const lemmaPhrase = [...nonStopDeps, lemmatizeNoun(head)].join(' ');
      if (catalog.lookup(phrase)) {
        registerEntity(phrase, { isProper: isUpperStart(head) || isUpperStart(nonStopDeps[0]) });
        matchedPhrase = true;
      } else if (lemmaPhrase !== phrase && catalog.lookup(lemmaPhrase)) {
        registerEntity(lemmaPhrase, { isProper: isUpperStart(head) || isUpperStart(nonStopDeps[0]) });
        matchedPhrase = true;
      } else if (catalog.lookupLexical(phrase.toLowerCase()).some((c) => c.kind === 'slot' || c.kind === 'intent')) {
        // Multi-word attribute/intent cue phrase (e.g. "melting point", "official language") — skip modifier noise like "melting"
        matchedPhrase = true;
      } else {
        for (const dep of nonStopDeps) {
          if (consumeMasked(dep)) continue;
          if (catalog.lookup(dep) || catalog.lookup(lemmatizeNoun(dep))) {
            registerEntity(dep, { isProper: isUpperStart(dep) });
          }
        }
      }
    }
    if (!matchedPhrase) {
      if (consumeMasked(head)) continue;
      registerEntity(head, { isProper: isUpperStart(head) || (head.length >= 4 && !STOP_WORDS.has(head.toLowerCase())) });
    }
  }

  const metaWire = circuit.byType('turn.meta')[0];
  if (metaWire) {
    circuit.rewriteWire(metaWire.id, { bound: ['true'] }, { replace: false, viaOp: 'lex.bind', wave });
  } else {
    added.push(circuit.makeWire('tm1', 'turn.meta', { bound: 'true', assimilated: 'false', replan_done: 'false' }, { bound: 'boolean', assimilated: 'boolean', replan_done: 'boolean' }));
  }

  circuit.applyPatch({ add: added }, { viaOp: 'lex.bind', wave });

  for (const e of entityOrder) {
    if (e.known && !e.fromFocus) {
      session.focus = [e.canonical, ...(session.focus || []).filter((x) => x !== e.canonical)].slice(0, 6);
    }
  }

  return {
    summary: `bound ${added.filter((w) => w.type === 'lex.cue').length} lex.cues, ${entityOrder.length} entities`,
  };
}

/**
 * Step 2a (g_interpret -> interpret.emit_claims): extract name assertions from all
 * sentence parses and like assertions from the primary syntax and its lexical cues.
 */
export function opInterpretEmitClaims({ circuit, ctx, wave }) {
  const { catalog } = ctx;
  const clauses = circuit.byType('syntax.clause');
  const lexCues = circuit.byType('lex.cue');
  const selfTokens = new Set(lexCues.filter((w) => attrFirst(w, 'kind') === 'self').map((w) => attrFirst(w, 'token')));
  const likeClaimTokens = new Set(
    lexCues.filter((w) => attrFirst(w, 'kind') === 'claim' && attrFirst(w, 'value') === 'user_like').map((w) => attrFirst(w, 'token')),
  );

  const added = [];
  let reportedName = null;
  for (const sentence of sentencesForNameClaims(circuit, ctx)) {
    for (const clause of sentence.circuit.byType('syntax.clause')) {
      const predicate = namePredicate(sentence.circuit, clause, catalog);
      if (!predicate) continue;
      const { name } = predicate;
      if (sentence.text !== sentence.unquoted && !sentence.unquoted.replace(/\s+/g, ' ').includes(name)) continue;
      reportedName = name;
    }
  }
  if (reportedName) {
    added.push(circuit.makeWire(circuit.nextId('tc'), 'turn.claim', {
      kind: 'user_name',
      key: 'name',
      val: reportedName,
    }, { kind: 'atom', key: 'atom', val: 'string' }));
  }

  for (const c of clauses) {
    if (attrFirst(c, 'form') !== 'declarative') continue;
    const verb = lemmatizeVerb(attrFirst(c, 'verb', ''));
    const subjInfo = nominalPhraseInfo(circuit, circuit.get(attrFirst(c, 'subject')));
    const subjLower = subjInfo.heads.map((h) => h.toLowerCase());
    const subjDepsLower = subjInfo.dependents.map((d) => d.toLowerCase());
    const isFirstPerson = subjLower.some((s) => selfTokens.has(s)) || (subjDepsLower.some((d) => selfTokens.has(d)) && subjLower.includes('name'));
    if (!isFirstPerson) continue;

    const compInfos = attrValues(c, 'complement').map((id) => nominalPhraseInfo(circuit, circuit.get(id)));
    if (likeClaimTokens.has(verb)) {
      for (const ci of compInfos) {
        for (const p of ci.phrases) {
          const ent = catalog.lookup(p) || catalog.lookup(lemmatizeNoun(p));
          const topic = ent ? ent.displayName : lemmatizeNoun(p);
          added.push(circuit.makeWire(circuit.nextId('tc'), 'turn.claim', {
            kind: 'user_like',
            key: 'taste',
            val: topic,
            stance: 'likes',
          }, { kind: 'atom', key: 'atom', val: 'atom', stance: 'atom' }));
          const existingEntity = circuit.byType('turn.entity').find((e) => attrFirst(e, 'name', '').toLowerCase() === topic.toLowerCase());
          if (existingEntity) {
            circuit.rewriteWire(existingEntity.id, { role: ['liked_topic'] }, { replace: false, viaOp: 'interpret.emit_claims', wave });
          }
        }
      }
    }
  }

  if (added.length) circuit.applyPatch({ add: added }, { viaOp: 'interpret.emit_claims', wave });
  return { summary: `emitted ${added.length} user claims` };
}

/**
 * Step 2b (g_interpret -> interpret.emit_question): triggered by Decision-Table rules for global intents.
 */
export function opInterpretEmitQuestion({ circuit, args, wave }) {
  const kind = args.kind || 'open_remark';
  const slotCue = circuit.byType('lex.cue').find((w) => attrFirst(w, 'kind') === 'slot');
  const attr = args.attr || (slotCue ? attrFirst(slotCue, 'value') : 'general');
  const qWire = circuit.makeWire(circuit.nextId('tq'), 'turn.question', {
    kind,
    attr,
    val: args.val || undefined,
  }, { kind: 'atom', attr: 'atom', val: 'atom' });
  circuit.applyPatch({ add: [qWire] }, { viaOp: 'interpret.emit_question', wave });
  return { summary: `emit question ${kind}:${attr}` };
}

/**
 * Step 2c (g_interpret -> interpret.resolve_clauses): resolve per-clause turn.question wires
 * purely from syntax.clause + lex.cue + turn.entity Blackboard wires.
 */
export function opInterpretResolveClauses({ circuit, ctx, wave }) {
  const clauses = circuit.byType('syntax.clause');
  const lexCues = circuit.byType('lex.cue');
  const entities = circuit.byType('turn.entity');
  const claims = circuit.byType('turn.claim');
  const textTrimmed = String(ctx.text ?? '').trim();

  const cuesForClause = (clauseId) => lexCues.filter((w) => attrFirst(w, 'clause') === clauseId);
  const hasCue = (list, kind, value = null) => list.some((w) => attrFirst(w, 'kind') === kind && (value === null || attrFirst(w, 'value') === value));
  const getSlotValue = (list) => {
    const slots = list.filter((w) => attrFirst(w, 'kind') === 'slot').map((w) => attrFirst(w, 'value'));
    return slots[0] || null;
  };
  const globalSlot = getSlotValue(lexCues);

  const questions = [];
  for (const c of clauses) {
    const form = attrFirst(c, 'form');
    const rawVerb = attrFirst(c, 'verb', '');
    const verb = lemmatizeVerb(rawVerb);
    const auxs = attrValues(c, 'auxiliary').map((a) => a.toLowerCase());
    const cCues = cuesForClause(c.id);
    // Avoid leaking another clause's slot onto an explicit ask_def clause ("Who was Marie Curie and why was her work important?")
    const clauseSlot = getSlotValue(cCues) || (clauses.length === 1 ? globalSlot : null);
    const cTokens = collectClauseOrderedTokens(circuit, c);

    const isQuestionClause =
      form === 'interrogative'
      || (cTokens.length > 0 && WH_WORDS.has(cTokens[0]))
      || (clauses.length === 1 && textTrimmed.endsWith('?'));

    if (isQuestionClause) {
      const hasShared = hasCue(cCues, 'intent', 'compare_shared_strong')
        || (entities.length >= 2 && hasCue(cCues, 'intent', 'compare_shared'));

      if (hasCue(lexCues, 'intent', 'self_bot')) {
        questions.push({ kind: 'self_bot', attr: 'identity', val: '', clause: c.id });
      } else if (hasCue(lexCues, 'intent', 'self_user')) {
        questions.push({ kind: 'self_user', attr: 'user_identity', val: '', clause: c.id });
      } else if (hasCue(cCues, 'intent', 'ask_tips') || hasCue(lexCues, 'intent', 'ask_tips')) {
        questions.push({ kind: 'ask_tips', attr: 'tips', val: '', clause: c.id });
      } else if (hasShared) {
        questions.push({ kind: 'compare_shared', attr: 'shared', val: '', clause: c.id });
      } else if (hasCue(cCues, 'intent', 'compare_diff')) {
        questions.push({
          kind: entities.length >= 2 ? 'compare_diff' : 'ask_prop',
          attr: clauseSlot || 'size_or_area',
          val: '',
          clause: c.id,
        });
      } else if (hasCue(cCues, 'intent', 'why')) {
        questions.push({ kind: 'why', attr: clauseSlot || verb || 'reason', val: clauseSlot || verb, clause: c.id });
      } else if (hasCue(cCues, 'intent', 'how_works')) {
        questions.push({ kind: 'how_works', attr: 'mechanism', val: '', clause: c.id });
      } else if (auxs.includes('can') || auxs.includes('could')) {
        questions.push({ kind: 'verify_ability', attr: 'can', val: verb, clause: c.id });
      } else if (clauseSlot === 'landlocked' && hasCue(cCues, 'intent', 'which')) {
        questions.push({ kind: 'ask_constraint', attr: 'landlocked', val: 'true', clause: c.id });
      } else if (clauseSlot && clauseSlot !== 'general') {
        questions.push({ kind: 'ask_prop', attr: clauseSlot, val: '', clause: c.id });
      } else if (hasCue(cCues, 'intent', 'ask_def')) {
        questions.push({ kind: 'ask_def', attr: 'about', val: '', clause: c.id });
      } else {
        questions.push({ kind: 'ask_prop', attr: 'general', val: '', clause: c.id });
      }
    } else if (hasCue(lexCues, 'intent', 'elaborate')) {
      questions.push({ kind: 'elaborate', attr: 'details', val: '', clause: c.id });
    } else if (hasCue(lexCues, 'intent', 'thanks')) {
      questions.push({ kind: 'thanks', attr: 'polite', val: '', clause: c.id });
    } else if (hasCue(cCues, 'intent', 'ask_tips') || hasCue(lexCues, 'intent', 'ask_tips')) {
      questions.push({ kind: 'ask_tips', attr: 'tips', val: '', clause: c.id });
    } else if (form === 'imperative' && (hasCue(cCues, 'intent', 'imperative_def') || hasCue(cCues, 'intent', 'enumerate') || hasCue(cCues, 'intent', 'compare_diff'))) {
      if (hasCue(cCues, 'intent', 'compare_diff')) {
        questions.push({ kind: 'compare_diff', attr: clauseSlot || 'general', val: '', clause: c.id });
      } else {
        questions.push({ kind: 'ask_def', attr: clauseSlot || 'about', val: '', clause: c.id });
      }
    }
  }

  if (!questions.length) {
    const hasGreet = hasCue(lexCues, 'intent', 'greet');
    const hasLikeClaim = claims.some((c) => attrFirst(c, 'kind') === 'user_like');
    questions.push({
      kind: hasLikeClaim ? 'open_remark' : (hasGreet && !entities.length ? 'greet' : 'open_remark'),
      attr: globalSlot || 'general',
      val: '',
    });
  }

  // Deduplicate redundant coordinated slots when a turn asks both ask_def and why on the same single entity
  const dedupedQuestions = [];
  const hasAskDef = questions.some((q) => q.kind === 'ask_def');
  for (const q of questions) {
    if (q.kind === 'why' && hasAskDef && entities.length <= 1) {
      if (!dedupedQuestions.some((d) => d.kind === 'why')) dedupedQuestions.push(q);
    } else if (!dedupedQuestions.some((d) => d.kind === q.kind && d.attr === q.attr)) {
      dedupedQuestions.push(q);
    }
  }

  const added = dedupedQuestions.map((q) => circuit.makeWire(circuit.nextId('tq'), 'turn.question', {
    kind: q.kind,
    attr: q.attr || 'general',
    val: q.val || undefined,
    clause: q.clause ? `$${q.clause}` : undefined,
  }, { kind: 'atom', attr: 'atom', val: 'atom', clause: 'ref' }));

  circuit.applyPatch({ add: added }, { viaOp: 'interpret.resolve_clauses', wave });
  return { summary: `questions=[${dedupedQuestions.map((q) => `${q.kind}:${q.attr}`).join(', ')}]` };
}

export function opInterpretMarkAssimilated({ circuit, wave }) {
  const metaWire = circuit.byType('turn.meta')[0];
  if (metaWire) {
    circuit.rewriteWire(metaWire.id, { assimilated: ['true'] }, { replace: false, viaOp: 'interpret.mark_assimilated', wave });
  }
  return { summary: 'assimilated=true' };
}
