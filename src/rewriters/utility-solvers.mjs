import { attrFirst } from '../core/sop.mjs';
import { questionedUserName } from '../core/session-identity.mjs';
import { lemmatizeNoun, lemmatizeVerb, STOP_WORDS, WH_WORDS } from '../knowledge/lemmatize.mjs';
import { splitSentencesClean } from '../nlu/reader.mjs';
import { trySolveLogicAndPuzzles } from './logic-solvers.mjs';
import { recentPatternIds, renderPolicyMove } from './transforms.mjs';

function stripDot(s) {
  const t = String(s ?? '').trim();
  return t.endsWith('.') ? t.slice(0, -1) : t;
}

function addUtilityFinding(circuit, added, data, wave) {
  const w = circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
    kind: data.kind,
    entity: data.entity || undefined,
    attr: data.attr || undefined,
    val: data.val !== undefined ? String(data.val) : undefined,
    answer_to: data.answerTo ? `$${data.answerTo}` : undefined,
    text: data.text,
    source_shard: data.sourceShard || 'utility',
    source_wire: data.sourceWire || undefined,
    interest: String(Number(data.interest ?? 6.0).toFixed(2)),
  }, {
    kind: 'atom',
    entity: 'atom',
    attr: 'atom',
    val: 'string',
    answer_to: 'ref',
    text: 'string',
    source_shard: 'string',
    source_wire: 'atom',
    interest: 'atom',
  });
  added.push(w);
  return w;
}

// =============================================================================
// 1. Recursive-Descent Math & Percentage Evaluator
// =============================================================================

function tokenizeMathExpr(raw) {
  const tokens = [];
  let i = 0;
  const s = String(raw ?? '').trim();
  // Bound recursion and prevent excessively long prompts from becoming expressions.
  if (s.length > 512) return null;
  while (i < s.length) {
    const ch = s[i];
    if (ch === ' ' || ch === '\t') {
      i++;
      continue;
    }
    if ('+-*/^()'.includes(ch)) {
      tokens.push({ t: 'op', v: ch });
      i++;
      continue;
    }
    const match = /^(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?/.exec(s.slice(i));
    if (!match) return null;
    const value = Number(match[0].replaceAll(',', ''));
    if (!Number.isFinite(value)) return null;
    tokens.push({ t: 'num', v: value });
    i += match[0].length;
  }
  return tokens;
}

function evalMathTokens(tokens) {
  if (!tokens || !tokens.length) return null;
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function parseExpr() {
    let val = parseTerm();
    if (val === null) return null;
    while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = next().v;
      const rhs = parseTerm();
      if (rhs === null) return null;
      val = op === '+' ? val + rhs : val - rhs;
      if (!Number.isFinite(val)) return null;
    }
    return val;
  }

  function parseTerm() {
    let val = parseUnary();
    if (val === null) return null;
    while (peek()?.t === 'op' && (peek().v === '*' || peek().v === '/')) {
      const op = next().v;
      const rhs = parseUnary();
      if (rhs === null) return null;
      if (op === '/' && rhs === 0) return null;
      val = op === '*' ? val * rhs : val / rhs;
      if (!Number.isFinite(val)) return null;
    }
    return val;
  }

  function parsePow() {
    let val = parsePrimary();
    if (val === null) return null;
    if (peek()?.t === 'op' && peek().v === '^') {
      next();
      const exp = parseUnary();
      if (exp === null) return null;
      val = Math.pow(val, exp);
      if (!Number.isFinite(val)) return null;
    }
    return val;
  }

  function parseUnary() {
    if (peek()?.t === 'op' && peek().v === '-') {
      next();
      const v = parseUnary();
      return v === null ? null : -v;
    }
    return parsePow();
  }

  function parsePrimary() {
    const tk = peek();
    if (!tk) return null;
    if (tk.t === 'op' && tk.v === '(') {
      next();
      const v = parseExpr();
      if (peek()?.t !== 'op' || peek().v !== ')') return null;
      next();
      return v;
    }
    if (tk.t === 'num') {
      next();
      return tk.v;
    }
    return null;
  }

  const res = parseExpr();
  if (res === null || pos !== tokens.length || !Number.isFinite(res)) return null;
  return res;
}

function formatNumberClean(n) {
  if (Number.isInteger(n)) return n.toLocaleString('en-US');
  return Number(n.toFixed(4)).toString();
}

const SMALL_NUM_WORDS = new Map([
  ['zero', 0], ['one', 1], ['two', 2], ['three', 3], ['four', 4],
  ['five', 5], ['six', 6], ['seven', 7], ['eight', 8], ['nine', 9],
  ['ten', 10], ['eleven', 11], ['twelve', 12], ['thirteen', 13], ['fourteen', 14],
  ['fifteen', 15], ['sixteen', 16], ['seventeen', 17], ['eighteen', 18], ['nineteen', 19],
]);

const TENS_NUM_WORDS = new Map([
  ['twenty', 20], ['thirty', 30], ['forty', 40], ['fifty', 50],
  ['sixty', 60], ['seventy', 70], ['eighty', 80], ['ninety', 90],
]);

function parseHyphenNumberWord(tok) {
  if (SMALL_NUM_WORDS.has(tok)) return SMALL_NUM_WORDS.get(tok);
  if (TENS_NUM_WORDS.has(tok)) return TENS_NUM_WORDS.get(tok);
  const dash = tok.indexOf('-');
  if (dash > 0) {
    const a = tok.slice(0, dash);
    const b = tok.slice(dash + 1);
    if (TENS_NUM_WORDS.has(a) && SMALL_NUM_WORDS.has(b) && SMALL_NUM_WORDS.get(b) < 10) {
      return TENS_NUM_WORDS.get(a) + SMALL_NUM_WORDS.get(b);
    }
  }
  return null;
}

function replaceNumberWordsInExpr(rawExpr) {
  const words = rawExpr.split(' ').filter(Boolean);
  const out = [];
  let i = 0;
  while (i < words.length) {
    const w = words[i].toLowerCase();
    const base = parseHyphenNumberWord(w);
    if (base !== null) {
      let total = base;
      if (TENS_NUM_WORDS.has(w) && i + 1 < words.length) {
        const nextSmall = SMALL_NUM_WORDS.get(words[i + 1].toLowerCase());
        if (nextSmall !== undefined && nextSmall < 10) {
          total += nextSmall;
          i += 1;
        }
      }
      if (i + 1 < words.length && words[i + 1].toLowerCase() === 'hundred') {
        total *= 100;
        i += 1;
        if (i + 1 < words.length) {
          const rem = parseHyphenNumberWord(words[i + 1].toLowerCase());
          if (rem !== null) {
            total += rem;
            i += 1;
          }
        }
      }
      out.push(String(total));
      i += 1;
      continue;
    }
    out.push(words[i]);
    i += 1;
  }
  return out.join(' ');
}

function arithmeticExpression(input) {
  const expr = input
    .replace(/\bmultiplied by\b/g, '*')
    .replace(/\bdivided by\b/g, '/')
    .replace(/\bplus\b/g, '+')
    .replace(/\bminus\b/g, '-')
    .replace(/\btimes\b/g, '*')
    .replace(/[a-z]+(?:-[a-z]+)?(?: [a-z]+(?:-[a-z]+)?)*/g, replaceNumberWordsInExpr);
  const tokens = tokenizeMathExpr(expr);
  const value = evalMathTokens(tokens);
  return value === null ? null : { expr, tokens, value };
}

function scalarMathAnswer(value, description) {
  if (!Number.isFinite(value)) return null;
  const formatted = formatNumberClean(value);
  // Keep very small nonzero results visible where fixed decimal rounding yields zero.
  const display = value !== 0 && formatted === '0' ? value.toPrecision(5) : formatted;
  return { value: display.replaceAll(',', ''), text: `${description} ${display}` };
}

function solveMath(text) {
  const expr = String(text ?? '').trim().toLowerCase()
    .replace(/(?:[?!]+|\.)$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:(?:what is|what's|how much (?:is|sis)|hoe much is|how many is|calculate|compute|evaluate|solve|i asked|i said|ok|and|but)\s+)+/, '');

  const powers = /^(?:enumerate|list) (?:the )?powers of (.+?) (?:until|up to|through) (.+)$/.exec(expr);
  if (powers) {
    const base = arithmeticExpression(powers[1])?.value;
    const limit = arithmeticExpression(powers[2])?.value;
    if (!Number.isSafeInteger(base) || base < 2 || !Number.isSafeInteger(limit) || limit < 1) return null;
    const values = [];
    for (let power = 1; power <= limit; power *= base) {
      values.push(power);
    }
    return {
      value: values.join(', '),
      text: `The powers of ${formatNumberClean(base)} up to ${formatNumberClean(limit)} are ${values.map(formatNumberClean).join(', ')}`,
    };
  }

  const unary = /^(?:the )?(square root|expon?ential) of (.+)$/.exec(expr);
  if (unary) {
    const operand = arithmeticExpression(unary[2]);
    if (!operand) return null;
    if (unary[1] === 'square root') {
      return scalarMathAnswer(Math.sqrt(operand.value), `The square root of ${operand.expr} is`);
    }
    return scalarMathAnswer(Math.exp(operand.value), `The natural exponential of ${operand.expr} is`);
  }

  const percentage = /^(.+?)\s*% of (.+)$/.exec(expr);
  if (percentage) {
    const percent = arithmeticExpression(percentage[1]);
    const base = arithmeticExpression(percentage[2]);
    if (!percent || !base) return null;
    return scalarMathAnswer(
      (percent.value / 100) * base.value,
      `${percent.expr}% of ${formatNumberClean(base.value)} is`,
    );
  }

  const result = arithmeticExpression(expr);
  if (!result || result.tokens.filter((token) => token.t === 'num').length < 2) return null;
  return scalarMathAnswer(result.value, `${result.expr} equals`);
}

export function trySolveMath(text) {
  return solveMath(text)?.text ?? null;
}

function utilityScalar(value) {
  return formatNumberClean(value).replaceAll(',', '');
}

// =============================================================================
// 2. Exact Unit & Temperature Converter
// =============================================================================

const UNIT_ALIASES = new Map([
  ['km', 'km'], ['kilometer', 'km'], ['kilometers', 'km'], ['kilometre', 'km'], ['kilometres', 'km'],
  ['mm', 'mm'], ['millimeter', 'mm'], ['millimeters', 'mm'], ['millimetre', 'mm'], ['millimetres', 'mm'],
  ['mi', 'mile'], ['mile', 'mile'], ['miles', 'mile'],
  ['m', 'm'], ['meter', 'm'], ['meters', 'm'], ['metre', 'm'], ['metres', 'm'],
  ['ft', 'ft'], ['foot', 'ft'], ['feet', 'ft'],
  ['cm', 'cm'], ['centimeter', 'cm'], ['centimeters', 'cm'],
  ['in', 'inch'], ['inch', 'inch'], ['inches', 'inch'],
  ['kg', 'kg'], ['kilogram', 'kg'], ['kilograms', 'kg'],
  ['lb', 'lb'], ['lbs', 'lb'], ['pound', 'lb'], ['pounds', 'lb'],
  ['g', 'g'], ['gram', 'g'], ['grams', 'g'],
  ['oz', 'oz'], ['ounce', 'oz'], ['ounces', 'oz'],
  ['l', 'L'], ['liter', 'L'], ['liters', 'L'], ['litre', 'L'], ['litres', 'L'],
  ['gal', 'gallon'], ['gallon', 'gallon'], ['gallons', 'gallon'],
  ['c', 'C'], ['celsius', 'C'], ['°c', 'C'],
  ['f', 'F'], ['fahrenheit', 'F'], ['°f', 'F'],
  ['k', 'K'], ['kelvin', 'K'],
]);

const LINEAR_FACTORS = {
  length: { km: 1000, m: 1, cm: 0.01, mm: 0.001, mile: 1609.344, ft: 0.3048, inch: 0.0254 },
  mass: { kg: 1000, g: 1, lb: 453.59237, oz: 28.349523125 },
  volume: { L: 1, gallon: 3.785411784 },
};

function solveUnitConversion(text) {
  const words = String(text ?? '')
    .replaceAll('?', ' ')
    .replaceAll(',', ' ')
    .split(' ')
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean);

  for (let i = 0; i < words.length; i++) {
    const num = Number(words[i]);
    if (Number.isNaN(num)) continue;
    const fromUnit = UNIT_ALIASES.get(words[i + 1]);
    if (!fromUnit) continue;
    // Look ahead for "to <unit>" or "in <unit>"
    let toUnit = null;
    for (let j = i + 2; j < Math.min(words.length, i + 6); j++) {
      if ((words[j] === 'to' || words[j] === 'in' || words[j] === 'into') && UNIT_ALIASES.get(words[j + 1])) {
        toUnit = UNIT_ALIASES.get(words[j + 1]);
        break;
      }
    }
    if (!toUnit || toUnit === fromUnit) continue;

    // Temperature
    if (['C', 'F', 'K'].includes(fromUnit) && ['C', 'F', 'K'].includes(toUnit)) {
      let cVal = num;
      if (fromUnit === 'F') cVal = ((num - 32) * 5) / 9;
      else if (fromUnit === 'K') cVal = num - 273.15;
      let out = cVal;
      if (toUnit === 'F') out = (cVal * 9) / 5 + 32;
      else if (toUnit === 'K') out = cVal + 273.15;
      return { value: utilityScalar(out), text: `${formatNumberClean(num)}°${fromUnit} equals ${formatNumberClean(out)}°${toUnit}` };
    }

    for (const grp of Object.values(LINEAR_FACTORS)) {
      if (fromUnit in grp && toUnit in grp) {
        const out = (num * grp[fromUnit]) / grp[toUnit];
        return { value: utilityScalar(out), text: `${formatNumberClean(num)} ${fromUnit} equals roughly ${formatNumberClean(out)} ${toUnit}` };
      }
    }
  }
  return null;
}

export function trySolveUnitConversion(text) {
  return solveUnitConversion(text)?.text ?? null;
}

// =============================================================================
// 3. Meta-Conversation, Practical Guides & Real-Chat Dataset Retriever
// =============================================================================

export function extractQueryKeywords(text, circuit) {
  const kws = new Set();
  const rawWords = String(text ?? '')
    .toLowerCase()
    .split(/[^a-z0-9.]+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w) && !WH_WORDS.has(w));
  for (const w of rawWords) {
    kws.add(w);
    const nl = lemmatizeNoun(w);
    if (nl.length >= 2) kws.add(nl);
    const vl = lemmatizeVerb(w);
    if (vl.length >= 2) kws.add(vl);
  }
  for (const n of circuit?.byType('syntax.nominal') || []) {
    const h = attrFirst(n, 'head', '').toLowerCase();
    for (const part of h.split('-')) {
      if (part.length >= 3 && !STOP_WORDS.has(part)) {
        kws.add(part);
        kws.add(lemmatizeNoun(part));
      }
    }
  }
  return [...kws];
}

export function opUtilitySolve({ circuit, ctx, wave }) {
  const { text, catalog, session } = ctx;
  const added = [];
  const q = circuit.byType('turn.question')[0];
  // Meta-self questions (about the bot or the user: self_bot, name_origin, self_user) are
  // where the NLU's generic question classifier is blind; the cue-bound intent pattern is the
  // authoritative reading there (the failure-cases "question-kind divergence" class, scoped to
  // target_scope=meta_self so ordinary questions keep the NLU's own classification).
  const metaSelfQKind = circuit
    .byType('turn.intent')
    .filter((w) => attrFirst(w, 'arg.target_scope', '') === 'meta_self')
    .map((w) => attrFirst(w, 'arg.q_kind', ''))
    .filter(Boolean)[0] || '';
  const qKind = metaSelfQKind || attrFirst(q, 'kind', 'open_remark');
  const qAttr = attrFirst(q, 'attr', '');

  // A purely social, session-command or epistemic turn carries no knowledge question: the salience
  // policy's `allow_retrieval=false` rules mean NO retrieval layer may answer it, so the utility
  // layer stands down too (it is the first solver most strategies call, before the shared
  // grounding path gets a chance). Data, not a phrase list: when_intent/unless_intent rules.
  const intentKinds = [...new Set(circuit.byType('turn.intent').map((w) => attrFirst(w, 'kind')).filter(Boolean))];
  if (catalog?.salience?.allowsRetrieval && !catalog.salience.allowsRetrieval(intentKinds)) {
    return { summary: 'retrieval skipped for a non-knowledge turn' };
  }

  // 0. Symbolic Logic, Syllogisms, Transitive Ordering, Propositional Fallacies & Riddles
  const logicAns = trySolveLogicAndPuzzles(text, session);
  if (logicAns) {
    addUtilityFinding(circuit, added, {
      kind: 'direct_fact',
      entity: logicAns.kind,
      attr: 'logic_solution',
      val: logicAns.text,
      text: logicAns.text,
      sourceShard: logicAns.shard,
      interest: 8.0,
    }, wave);
    circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
    return { summary: `solved logic (${logicAns.kind})` };
  }

  // A complete arithmetic expression takes priority over generic typo and word lookup.
  const questions = splitSentencesClean(text).filter((sentence) => sentence.endsWith('?'));
  const questionText = questions.length === 1 ? questions[0].split(':').at(-1).trim() : null;
  const mathAns = solveMath(text) || (questionText && questionText !== text && solveMath(questionText));
  if (mathAns) {
    addUtilityFinding(circuit, added, {
      kind: 'direct_fact',
      entity: 'math',
      attr: 'calculation',
      val: mathAns.value,
      text: mathAns.text,
      sourceShard: 'utility:math',
      interest: 7.5,
    }, wave);
    circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
    return { summary: 'solved arithmetic expression' };
  }

  // 0a. Classic CRT / lateral-thinking riddles in `challenges-and-riddles.sop` (priority before word lookup)
  const challengeTokens = extractQueryKeywords(text, circuit);
  const chalMatches = catalog.matchPracticalQa({ tokens: challengeTokens, qType: 'what', limit: 2 })
    .filter((m) => m.shardId?.includes('challenges') && m.matchedCount >= 3);
  if (chalMatches.length) {
    const best = chalMatches[0];
    const fullText = best.detail ? `${stripDot(best.answer)}. ${stripDot(best.detail)}` : stripDot(best.answer);
    addUtilityFinding(circuit, added, {
      kind: 'direct_fact',
      entity: best.topic,
      attr: 'challenge_solution',
      val: best.answer,
      text: fullText,
      sourceShard: best.shardId,
      sourceWire: best.wireId,
      interest: 8.0,
    }, wave);
    circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
    return { summary: `solved challenge (${best.wireId})` };
  }

  // 0b. Pragmatic dialogue-act & gibberish / anti-repeat handling
  const cleanWords = String(text ?? '').trim().toLowerCase().replaceAll(',', ' ').replaceAll('.', ' ').replaceAll('!', ' ').replaceAll('?', ' ').split(' ').filter(Boolean);
  const hasTripleRepeat = cleanWords.some((w) => {
    for (let i = 0; i <= w.length - 3; i++) {
      if (w[i] === w[i + 1] && w[i] === w[i + 2]) return true;
    }
    return false;
  });
  const nonKnownShort = cleanWords.length === 1 && cleanWords[0].length <= 5
    && !STOP_WORDS.has(cleanWords[0])
    && !['hi', 'hey', 'hello', 'yes', 'no', 'ok', 'sure', 'why', 'how', 'more', 'thanks'].includes(cleanWords[0])
    && !catalog.lookup(cleanWords[0])
    && !catalog.lookupLexical(cleanWords[0]).length;

  if (hasTripleRepeat || nonKnownShort) {
    addUtilityFinding(circuit, added, {
      kind: 'direct_fact',
      entity: 'assistant',
      attr: 'clarify_typo',
      text: `That looks like a typo or test message ("${String(text).trim()}") — ask me a question, logic puzzle, or topic whenever you're ready`,
      sourceShard: 'session.meta',
      interest: 7.2,
    }, wave);
    circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
    return { summary: 'detected gibberish/typo input' };
  }

  const deliveredSet = new Set(session.deliveredSentences || []);
  const normSent = (s) => stripDot(s).toLowerCase().trim();
  const isFreshSentence = (s) => s && s.split(' ').length >= 4 && !deliveredSet.has(normSent(s));

  const isStopRepeat = (cleanWords.includes('repeat') && (cleanWords.includes('not') || cleanWords.includes('stop') || cleanWords.includes("don't")))
    || (cleanWords.includes('something') && cleanWords.includes('else'))
    || (cleanWords.includes('change') && cleanWords.includes('topic'));

  if (isStopRepeat) {
    // Switch cleanly away from stale focus to a fresh unvisited general-culture item
    const freshEnt = catalog
      .queryEntities((e) => e.types.has('k.culture.item') && !(session.focus || []).includes(e.displayName))
      .find((e) => {
        const lf = catalog.getAttr(e, 'causal_fact')[0] || catalog.getAttr(e, 'lead_fact')[0];
        return lf && isFreshSentence(lf);
      });
    if (freshEnt) {
      const lf = catalog.getAttr(freshEnt, 'causal_fact')[0] || catalog.getAttr(freshEnt, 'lead_fact')[0];
      session.focus = [freshEnt.displayName, ...(session.focus || []).filter((x) => x !== freshEnt.displayName)].slice(0, 6);
      addUtilityFinding(circuit, added, {
        kind: 'direct_fact',
        entity: freshEnt.displayName,
        attr: 'topic_switch',
        val: lf,
        text: `Fair enough — let's switch to ${freshEnt.displayName}: ${stripDot(lf)}`,
        sourceShard: [...freshEnt.shards][0] || 'culture',
        interest: 7.5,
      }, wave);
      circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
      return { summary: `switched topic to ${freshEnt.displayName}` };
    }
  }

  const AFFIRM_WORDS = new Set(['yes', 'yeah', 'yep', 'sure', 'ok', 'okay', 'connect', 'more', 'continue', 'go', 'ahead', 'please']);
  const isShortAffirmative = cleanWords.length >= 1 && cleanWords.length <= 4
    && cleanWords.some((w) => ['yes', 'yeah', 'yep', 'connect', 'continue', 'ahead'].includes(w))
    && cleanWords.every((w) => AFFIRM_WORDS.has(w) || STOP_WORDS.has(w));

  if (isShortAffirmative && (!circuit.byType('turn.entity').length || cleanWords.length <= 3)) {
    const focusEnts = (session.focus || []).map((n) => catalog.lookup(n)).filter(Boolean);
    for (const ent of focusEnts) {
      // First offer an unspoken substantive fact about the current focus entity
      for (const attr of ['detail_fact', 'causal_fact', 'effect', 'colour_why', 'about', 'lead_fact']) {
        const val = catalog.getAttr(ent, attr)[0];
        if (val && isFreshSentence(val)) {
          addUtilityFinding(circuit, added, {
            kind: 'direct_fact',
            entity: ent.displayName,
            attr,
            val,
            text: stripDot(val),
            sourceShard: [...ent.shards][0] || 'culture',
            interest: 7.4,
          }, wave);
          circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
          return { summary: `continued focus on ${ent.displayName}` };
        }
      }
      // Second, follow explicit 1-hop graph neighbors (creator, influence, border, shared field/era)
      for (const rel of ['influenced_by', 'creator', 'notable_work', 'effect', 'cause', 'neighbour', 'relative']) {
        for (const val of catalog.getAttr(ent, rel)) {
          const nb = catalog.lookup(val);
          if (!nb) continue;
          const nbFact = catalog.getAttr(nb, 'lead_fact')[0] || catalog.getAttr(nb, 'causal_fact')[0] || catalog.getAttr(nb, 'about')[0];
          if (nbFact && isFreshSentence(nbFact)) {
            session.focus = [nb.displayName, ...(session.focus || []).filter((x) => x !== nb.displayName)].slice(0, 6);
            addUtilityFinding(circuit, added, {
              kind: 'direct_fact',
              entity: nb.displayName,
              attr: rel,
              val: nbFact,
              text: `${ent.displayName} connects naturally to ${nb.displayName}: ${stripDot(nbFact)}`,
              sourceShard: [...nb.shards][0] || 'culture',
              interest: 7.4,
            }, wave);
            circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
            return { summary: `connected ${ent.displayName} -> ${nb.displayName}` };
          }
        }
      }
      // Third, bridge to another k.culture.item sharing the same era or field!
      const eras = catalog.getAttr(ent, 'era');
      const fields = catalog.getAttr(ent, 'field');
      const peer = catalog.queryEntities((e) =>
        e.key !== ent.key && e.types.has('k.culture.item')
        && (catalog.getAttr(e, 'era').some((x) => eras.includes(x)) || catalog.getAttr(e, 'field').some((x) => fields.includes(x))),
      ).find((e) => {
        const f = catalog.getAttr(e, 'lead_fact')[0];
        return f && isFreshSentence(f);
      });
      if (peer) {
        const peerFact = catalog.getAttr(peer, 'lead_fact')[0];
        session.focus = [peer.displayName, ...(session.focus || []).filter((x) => x !== peer.displayName)].slice(0, 6);
        addUtilityFinding(circuit, added, {
          kind: 'direct_fact',
          entity: peer.displayName,
          attr: 'cultural_bridge',
          val: peerFact,
          text: `Related to ${ent.displayName}, you might find ${peer.displayName} intriguing: ${stripDot(peerFact)}`,
          sourceShard: [...peer.shards][0] || 'culture',
          interest: 7.3,
        }, wave);
        circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
        return { summary: `bridged ${ent.displayName} -> ${peer.displayName}` };
      }
    }
  }

  // A. Exact Unit Conversion
  const unitAns = solveUnitConversion(text);
  if (unitAns) {
    addUtilityFinding(circuit, added, {
      kind: 'direct_fact',
      entity: 'unit',
      attr: 'conversion',
      val: unitAns.value,
      text: unitAns.text,
      sourceShard: 'utility:units',
      interest: 7.5,
    }, wave);
    circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
    return { summary: 'solved unit conversion' };
  }

  // B. Meta-conversational intents (self_bot, self_user, second-person social/critique, thanks, elaborate)
  // Self-family answers (identity, name origin): the WORDING lives in
  // knowledge/rules/discourse/patterns.sop (moves self_identity / self_name_origin),
  // the NAME in knowledge/preferences/identity.sop — no English template in code.
  if (qKind === 'self_bot' || qKind === 'name_origin') {
    const move = qKind === 'name_origin' ? 'self_name_origin' : 'self_identity';
    const rendered = renderPolicyMove({
      realizer: ctx.realizer || null,
      move,
      rng: ctx.rng || null,
      slots: {},
      conditions: [],
      used: recentPatternIds(ctx.session || {}, 6),
      tone: ctx.prefs?.get ? ctx.prefs.get('tone', null) : null,
    });
    const botName = ctx.prefs?.get ? ctx.prefs.get('pref.bot_name', 'the assistant') : 'the assistant';
    const fallback = qKind === 'name_origin'
      ? `${botName} carries the name of R. Daneel Olivaw, Asimov's honest robot`
      : `I am ${botName}, a symbolic reasoning system over SOP Lang circuits`;
    addUtilityFinding(circuit, added, {
      kind: 'direct_fact',
      entity: 'assistant',
      attr: qKind === 'name_origin' ? 'name_origin' : 'identity',
      text: rendered?.text || fallback,
      sourceShard: rendered?.patternId ? `discourse:${rendered.patternId}` : 'session.self',
      interest: 7.0,
    }, wave);
    circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
    return { summary: qKind === 'name_origin' ? 'answered the name origin' : 'answered bot identity' };
  }

  if (qKind === 'self_user') {
    const likes = session.memory?.likes || [];
    // The self_user cue also covers broad identity and name verification questions.
    const asksForName = circuit.byType('lex.cue').some((cue) =>
      attrFirst(cue, 'kind') === 'intent' && attrFirst(cue, 'value') === 'self_user_name');
    const nameAnswer = asksForName ? session.userName : null;
    const questionedName = questionedUserName(text, session);
    const namedThisTurn = circuit.byType('turn.claim').some((claim) => attrFirst(claim, 'kind') === 'user_name');
    const priorName = questionedName && questionedName !== session.userName;
    const state = priorName ? 'prior_name'
      : !session.userName ? 'unnamed' : namedThisTurn ? 'introduced' : 'current';
    const conditions = likes.length && !priorName ? [`${state}_with_likes`, state] : [state];
    const rendered = renderPolicyMove({
      realizer: ctx.realizer || null,
      move: 'user_identity',
      rng: ctx.rng || null,
      slots: { name: session.userName, former_name: questionedName, likes: likes.join(', ') },
      conditions,
      used: recentPatternIds(session, 6),
      tone: ctx.prefs?.get ? ctx.prefs.get('tone', null) : null,
    });
    if (!rendered) return { summary: 'user identity pattern unavailable' };
    addUtilityFinding(circuit, added, {
      kind: 'direct_fact',
      entity: 'user',
      attr: 'user_identity',
      val: nameAnswer || rendered.text,
      answerTo: nameAnswer ? q?.id : undefined,
      text: rendered.text,
      sourceShard: 'session.self',
      sourceWire: `discourse:${rendered.patternId}`,
      interest: 7.0,
    }, wave);
    circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
    return { summary: 'answered user identity' };
  }

  // Second-person ("you") social/critique & "Do you know <Entity>?" turns driven by syntax.clause
  const youClause = circuit.byType('syntax.clause').find((cl) => {
    const subjW = circuit.get(attrFirst(cl, 'subject'));
    return subjW && attrFirst(subjW, 'head', '').toLowerCase() === 'you';
  });
  if (youClause) {
    const yVerb = lemmatizeVerb(attrFirst(youClause, 'verb', '').toLowerCase());
    const yModTokens = cleanWords;

    const CRITIQUE_WORDS = new Set(['stupid', 'dumb', 'useless', 'broken', 'random', 'weird', 'nonsense', 'bad', 'terrible']);
    const hitCrit = yModTokens.find((t) => CRITIQUE_WORDS.has(t));
    if (hitCrit) {
      const critReply = hitCrit === 'random'
        ? "Fair point — I shouldn't drop unprompted trivia on simple greetings. Ask me a direct factual question, math, logic, or teach me a rule right here and I'll stay focused"
        : "Fair critique — I'm a symbolic SOP Lang engine, not a giant neural LLM, so casual phrasing can still trip me up. Ask me a clear factual question, arithmetic, a logic puzzle, or teach me a rule";
      addUtilityFinding(circuit, added, {
        kind: 'direct_fact',
        entity: 'assistant',
        attr: 'critique_ack',
        val: critReply,
        text: critReply,
        sourceShard: 'session.meta',
        interest: 7.2,
      }, wave);
      circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
      return { summary: `acknowledged critique (${hitCrit})` };
    }

    if ((yVerb === 'like' || yVerb === 'love') && yModTokens.some((t) => t === 'me' || t === 'us')) {
      const msg = `I don't have human feelings since I run on symbolic SOP circuits, but I genuinely appreciate chatting with you${session.userName ? `, ${session.userName}` : ''}`;
      addUtilityFinding(circuit, added, {
        kind: 'direct_fact',
        entity: 'assistant',
        attr: 'social',
        val: msg,
        text: msg,
        sourceShard: 'session.meta',
        interest: 7.0,
      }, wave);
      circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
      return { summary: 'answered social rapport question' };
    }

    if (yVerb === 'be' && yModTokens.includes('how') && yModTokens.length <= 5) {
      const msg = `My symbolic SOP circuits are running smoothly${session.userName ? `, ${session.userName}` : ''}! What topic, math, or question would you like to tackle?`;
      addUtilityFinding(circuit, added, {
        kind: 'direct_fact',
        entity: 'assistant',
        attr: 'status',
        val: msg,
        text: msg,
        sourceShard: 'session.meta',
        interest: 7.0,
      }, wave);
      circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
      return { summary: 'answered status greeting' };
    }

    if (yVerb === 'know') {
      const knownTe = circuit.byType('turn.entity').find((e) => attrFirst(e, 'known') === 'true');
      if (knownTe) {
        const ent = catalog.lookup(attrFirst(knownTe, 'name'));
        if (ent) {
          const isAClass = catalog.getAttr(ent, 'is_a')[0];
          const freshDetail = ['detail_fact', 'lead_fact', 'about', 'gloss']
            .map((k) => catalog.getAttr(ent, k)[0])
            .find((v) => v && isFreshSentence(v));
          const summaryBit = freshDetail
            ? ` — ${stripDot(freshDetail)}`
            : (isAClass ? ` (classified as a ${isAClass})` : '');
          const msg = `Yes, ${ent.displayName} is in my knowledge graph${summaryBit}. What would you like to ask about ${ent.displayName}?`;
          addUtilityFinding(circuit, added, {
            kind: 'direct_fact',
            entity: ent.displayName,
            attr: 'epistemic_confirm',
            val: msg,
            text: msg,
            sourceShard: [...ent.shards][0] || 'k.words',
            interest: 7.1,
          }, wave);
          circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
          return { summary: `confirmed knowing ${ent.displayName}` };
        }
      }
    }
  }

  if (qKind === 'thanks') {
    const focus = session.focus?.[0];
    addUtilityFinding(circuit, added, {
      kind: 'direct_fact',
      entity: 'assistant',
      attr: 'thanks',
      text: focus
        ? `You're welcome${session.userName ? `, ${session.userName}` : ''}! Whenever you want to explore more about ${focus} or switch to a new topic, just ask`
        : `You're welcome${session.userName ? `, ${session.userName}` : ''}! Happy to help anytime`,
      sourceShard: 'session.meta',
      interest: 6.5,
    }, wave);
    circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
    return { summary: 'answered thanks' };
  }

  if (qKind === 'elaborate' && session.focus?.length) {
    const target = catalog.lookup(session.focus[0]);
    if (target) {
      const saidSet = new Set((session.said || []).map((s) => `${s.entity}|${s.key}|${s.val}`));
      for (const attr of ['detail_fact', 'causal_fact', 'effect', 'notable_work', 'colour_why', 'about', 'neighbour', 'capital']) {
        const vals = catalog.getAttr(target, attr);
        if (!vals.length) continue;
        const val = vals[0];
        if (saidSet.has(`${target.displayName}|${attr}|${val}`)) continue;
        addUtilityFinding(circuit, added, {
          kind: 'direct_fact',
          entity: target.displayName,
          attr,
          val,
          text: stripDot(val),
          sourceShard: [...target.shards][0] || 'culture',
          interest: 6.5,
        }, wave);
        break;
      }
    }
    if (added.length) {
      circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
      return { summary: 'elaborated on focus topic' };
    }
  }

  // C. Mechanism (`how_works`) on known entities (culture causal_fact/lead_fact + practical guides)
  if (qKind === 'how_works' || qAttr === 'mechanism' || qKind === 'ask_tips') {
    const ents = circuit
      .byType('turn.entity')
      .filter((e) => attrFirst(e, 'known') === 'true')
      .map((e) => catalog.lookup(attrFirst(e, 'name')))
      .filter(Boolean);

    // Check practical/how-to dataset wires first when strong match exists!
    const qKws = extractQueryKeywords(text, circuit);
    const qaMatches = catalog.matchPracticalQa({
      tokens: qKws,
      qType: qKind === 'ask_tips' ? 'tips' : 'how',
      limit: 2,
    });
    if (qaMatches.length) {
      const best = qaMatches[0];
      addUtilityFinding(circuit, added, {
        kind: 'direct_fact',
        entity: best.topic,
        attr: 'practical_answer',
        val: best.answer,
        text: best.detail ? `${stripDot(best.answer)}. ${stripDot(best.detail)}` : stripDot(best.answer),
        sourceShard: best.shardId,
        sourceWire: best.wireId,
        interest: 7.0,
      }, wave);
      circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
      return { summary: `matched practical QA (${best.wireId})` };
    }

    for (const ent of ents) {
      const f = catalog.getAttr(ent, 'causal_fact')[0] || catalog.getAttr(ent, 'lead_fact')[0] || catalog.getAttr(ent, 'detail_fact')[0];
      if (f) {
        addUtilityFinding(circuit, added, {
          kind: 'direct_fact',
          entity: ent.displayName,
          attr: 'mechanism',
          val: f,
          text: stripDot(f),
          sourceShard: [...ent.shards][0] || 'culture',
          interest: 6.2,
        }, wave);
      }
    }
    if (added.length) {
      circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
      return { summary: 'resolved mechanism from culture circuit' };
    }
  }

  // D. High-precision practical / TruthfulQA match when the question closely matches a dedicated QA entry
  const qKws = extractQueryKeywords(text, circuit);
  const qType = qKind === 'why' ? 'why' : (qKind === 'how_works' ? 'how' : (qKind === 'ask_tips' ? 'tips' : 'what'));
  const hasKnownCultureOrGeo = circuit
    .byType('turn.entity')
    .filter((e) => attrFirst(e, 'known') === 'true')
    .some((e) => {
      const ent = catalog.lookup(attrFirst(e, 'name'));
      return ent && (ent.types.has('k.culture.item') || ent.types.has('k.geo.country') || ent.types.has('k.space.body') || ent.types.has('k.animals.animal'));
    });
  const hasUnknown = circuit.byType('turn.entity').some((e) => attrFirst(e, 'known') !== 'true' && attrFirst(e, 'proper_unknown') === 'true');

  if (!hasKnownCultureOrGeo && !hasUnknown && !['compare_diff', 'compare_shared', 'what_if', 'summarize', 'compose', 'verify_ability', 'verify_prop'].includes(qKind)) {
    const hiMatches = catalog.matchPracticalQa({ tokens: qKws, qType, limit: 1 });
    if (hiMatches.length && (hiMatches[0].matchedCount >= 3 || (hiMatches[0].category === 'truthful' && hiMatches[0].matchedCount >= 2 && hiMatches[0].score >= 0.95))) {
      const best = hiMatches[0];
      const mythNote = best.myth && best.category === 'truthful' ? ` (a common misconception is "${stripDot(best.myth)}")` : '';
      const fullText = `${stripDot(best.answer)}${best.detail ? `. ${stripDot(best.detail)}` : ''}${mythNote}`;
      addUtilityFinding(circuit, added, {
        kind: 'direct_fact',
        entity: best.topic,
        attr: best.category,
        val: best.answer,
        text: fullText,
        sourceShard: best.shardId,
        sourceWire: best.wireId,
        interest: 7.0,
      }, wave);
      circuit.applyPatch({ add: added }, { viaOp: 'utility.solve', wave });
      return { summary: `high-precision QA hit (${best.wireId})` };
    }
  }

  return { summary: 'no utility match' };
}
