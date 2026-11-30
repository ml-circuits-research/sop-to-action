import { attrFirst, attrValues } from '../core/sop.mjs';
import { lemmatizeNoun, lemmatizeVerb, NON_ENTITY_NOUNS, PRONOUNS, STOP_WORDS, WH_WORDS } from '../knowledge/lemmatize.mjs';

function cleanWord(w) {
  return String(w ?? '').trim();
}

function nominalPhraseInfo(circuit, wire) {
  if (!wire) return { heads: [], dependents: [], phrases: [], rawWords: [] };
  if (wire.type === 'syntax.coordination') {
    const sub = attrValues(wire, 'conjunct').map((id) => circuit.get(id)).filter(Boolean);
    const merged = { heads: [], dependents: [], phrases: [], rawWords: [] };
    for (const s of sub) {
      const info = nominalPhraseInfo(circuit, s);
      merged.heads.push(...info.heads);
      merged.dependents.push(...info.dependents);
      merged.phrases.push(...info.phrases);
      merged.rawWords.push(...info.rawWords);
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
  };
}

function resolveEntityCandidate(rawWord, catalog, session, { isProper = false, forceAnaphor = false } = {}) {
  const lower = rawWord.toLowerCase();
  if (!lower || STOP_WORDS.has(lower) || WH_WORDS.has(lower)) return null;

  if (forceAnaphor || PRONOUNS.has(lower)) {
    if (forceAnaphor || ['it', 'its', 'they', 'them', 'their', 'those', 'these'].includes(lower)) {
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
  const lemma = lemmatizeNoun(lower);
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

  if (isProper || lower.length >= 4) {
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

function isPureActionEntity(ent) {
  if (!ent) return false;
  return ent.types.size === 1 && ent.types.has('k.actions.action');
}

function detectClauseAttribute(clauseTextLower) {
  if (/\b(border|borders|neighbour|neighbours|neighbor|neighbors)\b/.test(clauseTextLower)) return 'neighbour';
  if (/\b(landlocked|coast|sea access)\b/.test(clauseTextLower)) return 'landlocked';
  if (/\b(capital)\b/.test(clauseTextLower)) return 'capital';
  if (/\b(population|how many people)\b/.test(clauseTextLower)) return 'population';
  if (/\b(area|size|big|bigger|large|larger|small|smaller)\b/.test(clauseTextLower)) return 'size_or_area';
  if (/\b(eat|eats|diet|food)\b/.test(clauseTextLower)) return 'eats';
  if (/\b(live|lives|habitat|where)\b/.test(clauseTextLower)) return 'habitat';
  if (/\b(wing|wings|part|parts)\b/.test(clauseTextLower)) return 'parts';
  if (/\b(leg|legs)\b/.test(clauseTextLower)) return 'legs';
  if (/\b(sound|say|noise)\b/.test(clauseTextLower)) return 'sound';
  if (/\b(baby|young)\b/.test(clauseTextLower)) return 'baby';
  if (/\b(colour|color|red|blue|green|yellow)\b/.test(clauseTextLower)) return 'colour';
  if (/\b(moon|moons)\b/.test(clauseTextLower)) return 'moons';
  if (/\b(ring|rings)\b/.test(clauseTextLower)) return 'rings';
  if (/\b(day|orbit|year)\b/.test(clauseTextLower)) return 'day_or_orbit';
  if (/\b(note|notes|chord|chords|scale|relative)\b/.test(clauseTextLower)) return 'music';
  if (/\b(made of|ingredient|ingredients)\b/.test(clauseTextLower)) return 'made_of';
  if (/\b(melting point|boiling point|taste|smell|density|atomic)\b/.test(clauseTextLower)) {
    return clauseTextLower.match(/\b(melting point|boiling point|taste|smell|density|atomic)\b/)[1].replace(/\s+/g, '_');
  }
  if (/\b(used for|use for|purpose)\b/.test(clauseTextLower)) return 'used_for';
  if (/\b(cover|covered|fur|feathers|scales)\b/.test(clauseTextLower)) return 'covering';
  if (/\b(speed|fast)\b/.test(clauseTextLower)) return 'speed_about';
  if (/\b(weight|heavy|weigh)\b/.test(clauseTextLower)) return 'weight_about';
  if (/\b(temperature|hot|cold)\b/.test(clauseTextLower)) return 'temperature_about';
  if (/\b(group|flock|pack|herd|pride)\b/.test(clauseTextLower)) return 'group';
  return null;
}

/**
 * Assimilate the syntactic circuit from soplang-nlu into rich implicit turn.* wires:
 * entities, user claims/preferences, explicit & multi-clause questions, and grounded world shards.
 */
export function opTurnAssimilate({ circuit, ctx, wave }) {
  const { catalog, session, text } = ctx;
  const textLower = String(text ?? '').toLowerCase();
  const clauses = circuit.byType('syntax.clause');
  const nominals = circuit.byType('syntax.nominal');
  const relations = circuit.byType('syntax.relation');

  const allWords = [];
  for (const n of nominals) allWords.push(attrFirst(n, 'head', ''), ...attrValues(n, 'dependent'));
  for (const c of clauses) {
    if (attrFirst(c, 'verb')) allWords.push(attrFirst(c, 'verb'));
    allWords.push(...attrValues(c, 'modifier'), ...attrValues(c, 'discourse'));
  }
  for (const w of allWords) catalog.ensureWordLoaded(w);
  for (const tok of textLower.match(/[a-z]+/g) || []) catalog.ensureWordLoaded(tok);
  for (const like of session.memory?.likes || []) catalog.ensureWordLoaded(like);

  const added = [];
  const seenEntities = new Set();
  const entityOrder = [];

  const registerEntity = (raw, { role = 'topic', isProper = false, forceAnaphor = false } = {}) => {
    const resolved = resolveEntityCandidate(raw, catalog, session, { isProper, forceAnaphor });
    if (!resolved) return null;
    const key = resolved.canonical.toLowerCase();
    if (!seenEntities.has(key)) {
      seenEntities.add(key);
      entityOrder.push(resolved);
      const id = circuit.nextId('te');
      added.push(circuit.makeWire(id, 'turn.entity', {
        name: resolved.canonical,
        surface: resolved.surface,
        known: resolved.known ? 'true' : 'false',
        from_focus: resolved.fromFocus ? 'true' : 'false',
        proper_unknown: (!resolved.known && resolved.properUnknown) ? 'true' : 'false',
        role,
      }, { name: 'atom', surface: 'string', known: 'atom', from_focus: 'atom', proper_unknown: 'atom', role: 'atom' }));
    }
    return resolved;
  };

  // Detect user name & personal preferences/claims from declarative clauses
  const userNamesFound = [];
  const userLikesFound = [];

  for (const c of clauses) {
    const form = attrFirst(c, 'form');
    const verb = lemmatizeVerb(attrFirst(c, 'verb', ''));
    const subjWire = circuit.get(attrFirst(c, 'subject'));
    const subjInfo = nominalPhraseInfo(circuit, subjWire);
    const compWires = attrValues(c, 'complement').map((id) => circuit.get(id)).filter(Boolean);
    const compInfos = compWires.map((w) => nominalPhraseInfo(circuit, w));

    const subjLower = subjInfo.heads.map((h) => h.toLowerCase());
    const isFirstPerson = subjLower.includes('i') || (subjInfo.dependents.map((d) => d.toLowerCase()).includes('my') && subjLower.includes('name'));

    if (form === 'declarative' && isFirstPerson) {
      if (subjLower.includes('name') && verb === 'be') {
        for (const ci of compInfos) {
          for (const h of ci.heads) {
            userNamesFound.push(h);
            added.push(circuit.makeWire(circuit.nextId('tc'), 'turn.claim', {
              kind: 'user_name',
              key: 'name',
              val: h,
            }, { kind: 'atom', key: 'atom', val: 'atom' }));
          }
        }
      } else if (['love', 'like', 'enjoy', 'prefer'].includes(verb)) {
        for (const ci of compInfos) {
          for (const p of ci.phrases) {
            const ent = registerEntity(p, { role: 'liked_topic' });
            const topic = ent?.canonical || lemmatizeNoun(p);
            userLikesFound.push(topic);
            added.push(circuit.makeWire(circuit.nextId('tc'), 'turn.claim', {
              kind: 'user_like',
              key: 'taste',
              val: topic,
              stance: 'likes',
            }, { kind: 'atom', key: 'atom', val: 'atom', stance: 'atom' }));
          }
        }
      }
    }
  }

  // Register entities from all nominals (excluding user name & relational meta nouns)
  const skipUserNames = new Set(userNamesFound.map((x) => x.toLowerCase()));
  for (const n of nominals) {
    const head = cleanWord(attrFirst(n, 'head', ''));
    if (!head || skipUserNames.has(head.toLowerCase())) continue;
    const deps = attrValues(n, 'dependent');
    const depsLower = deps.map((d) => d.toLowerCase());
    const nonStopDeps = deps.filter((d) => !STOP_WORDS.has(d.toLowerCase()) && !WH_WORDS.has(d.toLowerCase()));

    // Handle anaphoric noun phrases like "those neighbours" -> resolve to session.focus[0]
    if (depsLower.some((d) => ['those', 'these', 'its', 'their'].includes(d)) && NON_ENTITY_NOUNS.has(lemmatizeNoun(head))) {
      registerEntity(head, { forceAnaphor: true });
      continue;
    }

    let matchedPhrase = false;
    if (nonStopDeps.length) {
      const phrase = [...nonStopDeps, head].join(' ');
      if (catalog.lookup(phrase)) {
        registerEntity(phrase, { isProper: /^[A-Z]/.test(head) });
        matchedPhrase = true;
      } else {
        for (const dep of nonStopDeps) {
          if (catalog.lookup(dep) || catalog.lookup(lemmatizeNoun(dep))) {
            registerEntity(dep, { isProper: /^[A-Z]/.test(dep) });
          }
        }
      }
    }
    if (!matchedPhrase) {
      registerEntity(head, { isProper: /^[A-Z]/.test(head) || (head.length >= 4 && !STOP_WORDS.has(head.toLowerCase())) });
    }
  }

  // Extract explicit & implicit questions PER CLAUSE (never bleeding "why" across clauses!)
  const globalAttr = detectClauseAttribute(textLower);
  const questions = [];

  if (/\b(summarize|summarise|summary|recap)\b/.test(textLower)) {
    questions.push({ kind: 'summarize', attr: 'dialogue', val: '' });
  } else if (/\b(compose|reflection|short essay|write a short|connect those ideas|tie those together)\b/.test(textLower)) {
    questions.push({ kind: 'compose', attr: 'reflection', val: '' });
  } else if (/\bwhat if\b/.test(textLower)) {
    questions.push({ kind: 'what_if', attr: globalAttr || 'rings', val: '' });
  } else {
    for (const c of clauses) {
      const form = attrFirst(c, 'form');
      const rawVerb = attrFirst(c, 'verb', '');
      const verb = lemmatizeVerb(rawVerb);
      const auxs = attrValues(c, 'auxiliary').map((a) => a.toLowerCase());
      const mods = attrValues(c, 'modifier').map((m) => m.toLowerCase());
      const subjW = circuit.get(attrFirst(c, 'subject'));
      const compWs = attrValues(c, 'complement').map((id) => circuit.get(id)).filter(Boolean);
      const relWords = relations
        .filter((r) => attrFirst(r, 'from') === c.id)
        .flatMap((r) => [attrFirst(r, 'marker', ''), ...nominalPhraseInfo(circuit, circuit.get(attrFirst(r, 'to'))).rawWords]);

      const clauseWords = [
        ...nominalPhraseInfo(circuit, subjW).rawWords,
        rawVerb,
        ...auxs,
        ...mods,
        ...compWs.flatMap((w) => nominalPhraseInfo(circuit, w).rawWords),
        ...relWords,
      ].filter(Boolean);
      const clauseTextLower = clauseWords.join(' ').toLowerCase();
      const clauseAttr = detectClauseAttribute(clauseTextLower) || globalAttr;

      const isQuestionClause = form === 'interrogative' || WH_WORDS.has(clauseWords[0]?.toLowerCase()) || (clauses.length === 1 && /\?$/.test(textLower));

      if (isQuestionClause) {
        const hasCommon = /\bcommon\b/.test(clauseTextLower) || (entityOrder.length >= 2 && /\b(both|share|similar|common)\b/.test(clauseTextLower));
        if (hasCommon) {
          questions.push({ kind: 'compare_shared', attr: 'shared', val: '', clause: c.id });
        } else if (/\b(compare|difference|versus|vs|between)\b/.test(clauseTextLower) || /\b(bigger|larger|smaller|older|longer|higher)\b/.test(clauseTextLower)) {
          questions.push({ kind: entityOrder.length >= 2 ? 'compare_diff' : 'ask_prop', attr: clauseAttr || 'size_or_area', val: '', clause: c.id });
        } else if (mods.includes('why') || /\bwhy\b/.test(clauseTextLower)) {
          questions.push({ kind: 'why', attr: clauseAttr || verb || 'reason', val: clauseAttr || verb, clause: c.id });
        } else if (auxs.includes('can') || auxs.includes('could')) {
          questions.push({ kind: 'verify_ability', attr: 'can', val: verb, clause: c.id });
        } else if (clauseAttr === 'landlocked' && /\bwhich\b/.test(clauseTextLower)) {
          questions.push({ kind: 'ask_constraint', attr: 'landlocked', val: 'true', clause: c.id });
        } else if (clauseAttr && clauseAttr !== 'general') {
          questions.push({ kind: 'ask_prop', attr: clauseAttr, val: '', clause: c.id });
        } else if (/\bwhat (is|are)\b/.test(clauseTextLower) || /\btell me about\b/.test(clauseTextLower)) {
          questions.push({ kind: 'ask_def', attr: 'about', val: '', clause: c.id });
        } else {
          questions.push({ kind: 'ask_prop', attr: 'general', val: '', clause: c.id });
        }
      } else if (form === 'imperative' && /\b(tell|describe|explain|compare)\b/.test(verb)) {
        if (/\bcompare\b/.test(verb)) questions.push({ kind: 'compare_diff', attr: clauseAttr || 'general', val: '', clause: c.id });
        else questions.push({ kind: 'ask_def', attr: clauseAttr || 'about', val: '', clause: c.id });
      }
    }
  }

  if (!questions.length) {
    const hasGreet = clauses.some((c) => attrValues(c, 'discourse').some((d) => /^(hi|hello|hey)$/i.test(d)))
      || /^(hi|hello|hey)\b/i.test(textLower);
    questions.push({
      kind: userLikesFound.length ? 'open_remark' : hasGreet && !entityOrder.length ? 'greet' : 'open_remark',
      attr: globalAttr || 'general',
      val: '',
    });
  }

  for (const q of questions) {
    added.push(circuit.makeWire(circuit.nextId('tq'), 'turn.question', {
      kind: q.kind,
      attr: q.attr || 'general',
      val: q.val || undefined,
      clause: q.clause ? `$${q.clause}` : undefined,
    }, { kind: 'atom', attr: 'atom', val: 'atom', clause: 'ref' }));
  }

  const metaWire = circuit.byType('turn.meta')[0];
  if (metaWire) {
    circuit.rewriteWire(metaWire.id, { assimilated: ['true'] }, { replace: false, viaOp: 'turn.assimilate', wave });
  } else {
    added.push(circuit.makeWire('tm1', 'turn.meta', { assimilated: 'true', replan_done: 'false' }, { assimilated: 'atom', replan_done: 'atom' }));
  }

  circuit.applyPatch({ add: added }, { viaOp: 'turn.assimilate', wave });

  for (const e of entityOrder) {
    if (e.known && !e.fromFocus) {
      session.focus = [e.canonical, ...(session.focus || []).filter((x) => x !== e.canonical)].slice(0, 6);
    }
  }

  return {
    summary: `entities=[${entityOrder.map((e) => `${e.canonical}${e.known ? '' : '(?)'}`).join(', ')}], questions=[${questions.map((q) => `${q.kind}:${q.attr}`).join(', ')}]`,
  };
}
