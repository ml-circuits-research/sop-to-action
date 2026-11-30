import { lemmatizeNoun } from '../knowledge/lemmatize.mjs';

function cleanClause(s) {
  return String(s ?? '').trim().replace(/[,;.!?]+$/, '').trim();
}

function normConcept(s) {
  const clean = cleanClause(s).toLowerCase().replace(/^(a|an|the)\s+/, '').trim();
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return lemmatizeNoun(parts[0]);
  return parts.map((p, idx) => (idx === parts.length - 1 ? lemmatizeNoun(p) : p)).join(' ');
}

function splitSentencesSafe(text) {
  return String(text ?? '')
    .split(/(?<=[.!?])\s+|\n+|(?=\b(?:what|which|who|where|when|how|is|are|can|do|does|will|must)\b)/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

// Re-join question clauses cleanly when split on sentence boundaries
const QUESTION_LEAD_WORDS = new Set(['is', 'are', 'can', 'do', 'does', 'who', 'what', 'which', 'could', 'will', 'would']);
const NON_SUBJECT_WORDS = new Set(['what', 'who', 'which', 'where', 'when', 'how', 'if', 'all', 'some', 'no']);

function extractPremisesAndQuestion(text) {
  const rawParts = String(text ?? '')
    .split(/(?<=[.?!;])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const premises = [];
  let question = '';
  for (let i = 0; i < rawParts.length; i++) {
    const p = rawParts[i];
    const firstW = p.toLowerCase().split(' ', 1)[0];
    const isQ = p.endsWith('?') || (i === rawParts.length - 1 && QUESTION_LEAD_WORDS.has(firstW));
    if (isQ) question = p;
    else {
      // Also split "All A are B, and all B are C" or "If P then Q, and Q is false"
      const sub = p.split(/\s*,\s+(?=(?:and\s+)?(?:all|every|no|some|if|none|not|every)\b)/i);
      for (const s of sub) premises.push(s.replace(/^and\s+/i, '').trim());
    }
  }
  return { premises, question };
}

// =============================================================================
// 1. Syllogism & Categorical Deduction (All / No / Some / Is-a + Fallacy check)
// =============================================================================

function trySolveSyllogism(text, session) {
  const { premises, question } = extractPremisesAndQuestion(text);
  const allStmts = [...premises, ...(question ? [] : [])];
  if (!premises.length && !session?.logicKB?.allEdges?.length) return null;

  const kb = session?.logicKB || {
    allEdges: [], // { sub, sup }
    noEdges: [],  // { a, b }
    someEdges: [], // { a, b }
    isaFacts: [], // { subj, cls }
  };

  let parsedAnyPremise = false;
  for (const raw of allStmts) {
    const s = cleanClause(raw);
    let m;
    if ((m = s.match(/^(?:all|every)\s+(.+?)\s+(?:are|is|have)\s+(.+)$/i))) {
      kb.allEdges.push({ sub: normConcept(m[1]), sup: normConcept(m[2]), rawSub: cleanClause(m[1]), rawSup: cleanClause(m[2]) });
      parsedAnyPremise = true;
    } else if ((m = s.match(/^no\s+(.+?)\s+(?:are|is|can|have)\s+(.+)$/i))) {
      kb.noEdges.push({ a: normConcept(m[1]), b: normConcept(m[2]), rawA: cleanClause(m[1]), rawB: cleanClause(m[2]) });
      parsedAnyPremise = true;
    } else if ((m = s.match(/^some\s+(.+?)\s+(?:are|is|have)\s+(.+)$/i))) {
      kb.someEdges.push({ a: normConcept(m[1]), b: normConcept(m[2]), rawA: cleanClause(m[1]), rawB: cleanClause(m[2]) });
      parsedAnyPremise = true;
    } else if ((m = s.match(/^([A-Z][a-zA-Z0-9_-]{1,24})\s+(?:is|are)\s+(?:a|an|the)?\s*(.+)$/))) {
      if (!NON_SUBJECT_WORDS.has(m[1].toLowerCase())) {
        kb.isaFacts.push({ subj: m[1].toLowerCase(), rawSubj: m[1], cls: normConcept(m[2]), rawCls: cleanClause(m[2]) });
        parsedAnyPremise = true;
      }
    }
  }

  if (session && parsedAnyPremise) session.logicKB = kb;
  if (!parsedAnyPremise && !question) return null;

  // Reachability in All A -> B transitive closure
  const supersOf = (start) => {
    const visited = new Map([[start, [start]]]);
    const queue = [start];
    while (queue.length) {
      const cur = queue.shift();
      for (const e of kb.allEdges) {
        if (e.sub === cur && !visited.has(e.sup)) {
          visited.set(e.sup, [...visited.get(cur), e.sup]);
          queue.push(e.sup);
        }
      }
    }
    return visited;
  };

  if (question && (kb.allEdges.length || kb.noEdges.length || kb.isaFacts.length)) {
    const qClean = cleanClause(question);

    // Pattern: "Are all X definitely/also Y?" / "Are all X Y?" / "Is every X a Y?"
    let qm = qClean.match(/^(?:are|is|must|will)\s+(?:all|every)\s+(.+?)\s+(?:definitely\s+|necessarily\s+|also\s+)?(?:be\s+|a\s+|an\s+)?(.+)$/i);
    if (qm) {
      const x = normConcept(qm[1]);
      const y = normConcept(qm[2]);
      const rawSubject = cleanClause(qm[1]);
      const subjectLabel = rawSubject.toLowerCase().endsWith('s') ? `all ${rawSubject}` : `every ${rawSubject}`;
      const chain = supersOf(x).get(y);
      if (chain) {
        return `Yes — by transitive deduction (${chain.join(' ⊆ ')}), ${subjectLabel} are guaranteed to be ${cleanClause(qm[2])}`;
      }
      // Check exclusion (No edge touching anything in supersOf(x) and supersOf(y))
      const xSupers = supersOf(x);
      const ySupers = supersOf(y);
      for (const ne of kb.noEdges) {
        if ((xSupers.has(ne.a) && ySupers.has(ne.b)) || (xSupers.has(ne.b) && ySupers.has(ne.a))) {
          return `No — ${cleanClause(qm[1])} and ${cleanClause(qm[2])} are mutually exclusive (${ne.rawA} and ${ne.rawB} do not overlap)`;
        }
      }
      // Check classic undistributed middle / conversion fallacy: "All A are B. Some/All C are B. Are all A C?"
      for (const e1 of kb.allEdges) {
        for (const e2 of [...kb.allEdges.map((z) => ({ a: z.sub, b: z.sup })), ...kb.someEdges]) {
          if (e1.sup === e2.b && ((e1.sub === x && e2.a === y) || (e2.a === x && e1.sub === y))) {
            return `Not necessarily — sharing category "${e1.rawSup}" does not entail that all ${cleanClause(qm[1])} are ${cleanClause(qm[2])} (classic undistributed-middle fallacy)`;
          }
        }
      }
      if (parsedAnyPremise) {
        return `Not necessarily — the given premises do not logically entail that all ${cleanClause(qm[1])} are ${cleanClause(qm[2])}`;
      }
    }

    // Pattern: "Is Socrates mortal?" / "Can X ...?" / "Is Alice a Y?"
    qm = qClean.match(/^(?:is|does|can|must|are)\s+([a-zA-Z0-9_-]{2,24})\s+(?:definitely\s+|necessarily\s+|a\s+|an\s+)?(.+)$/i);
    if (qm) {
      const subj = qm[1].toLowerCase();
      const pred = normConcept(qm[2]);
      const facts = kb.isaFacts.filter((f) => f.subj === subj);
      if (facts.length) {
        for (const f of facts) {
          const allMap = supersOf(f.cls);
          if (allMap.has(pred)) {
            const path = allMap.get(pred);
            return `Yes — ${f.rawSubj} is a ${f.rawCls}, and since ${path.join(' → ')}, ${f.rawSubj} is ${cleanClause(qm[2])}`;
          }
          for (const ne of kb.noEdges) {
            if ((allMap.has(ne.a) && ne.b === pred) || (allMap.has(ne.b) && ne.a === pred)) {
              return `No — ${f.rawSubj} is a ${f.rawCls}, and no ${ne.rawA} can be ${ne.rawB}`;
            }
          }
        }
        return `Not necessarily — knowing ${facts[0].rawSubj} is a ${facts[0].rawCls} does not prove ${cleanClause(qm[2])} from the given rules`;
      }
    }
  }
  return null;
}

// =============================================================================
// 2. Transitive Ordering / Comparison DAG Solver
// =============================================================================

const ADJ_POLARITY = new Map([
  ['taller', ['height', 1]], ['shorter', ['height', -1]],
  ['tallest', ['height', 1]], ['shortest', ['height', -1]],
  ['older', ['age', 1]], ['younger', ['age', -1]],
  ['oldest', ['age', 1]], ['youngest', ['age', -1]],
  ['faster', ['speed', 1]], ['slower', ['speed', -1]],
  ['fastest', ['speed', 1]], ['slowest', ['speed', -1]],
  ['bigger', ['size', 1]], ['larger', ['size', 1]], ['smaller', ['size', -1]],
  ['biggest', ['size', 1]], ['largest', ['size', 1]], ['smallest', ['size', -1]],
  ['heavier', ['weight', 1]], ['lighter', ['weight', -1]],
  ['heaviest', ['weight', 1]], ['lightest', ['weight', -1]],
  ['higher', ['level', 1]], ['lower', ['level', -1]],
  ['highest', ['level', 1]], ['lowest', ['level', -1]],
  ['earlier', ['time', 1]], ['later', ['time', -1]],
  ['earliest', ['time', 1]], ['latest', ['time', -1]],
]);

function trySolveOrdering(text) {
  const { premises, question } = extractPremisesAndQuestion(text);
  const allClauses = text.split(/(?<=[.?!;])\s+|\s+and\s+/i).map((c) => c.trim()).filter(Boolean);
  const edgesByDim = new Map(); // dim -> Map<higher, Set<lower>>
  const displayNames = new Map();

  for (const clause of [...premises, ...allClauses]) {
    if (clause.endsWith('?')) continue;
    const m = cleanClause(clause).match(/^([A-Z][a-zA-Z0-9_-]{1,24})\s+is\s+(taller|shorter|older|younger|faster|slower|bigger|larger|smaller|heavier|lighter|higher|lower|earlier|later)\s+than\s+([A-Z][a-zA-Z0-9_-]{1,24})$/);
    if (!m) continue;
    const [, rawA, adj, rawB] = m;
    const info = ADJ_POLARITY.get(adj.toLowerCase());
    if (!info) continue;
    const [dim, dir] = info;
    const a = rawA.toLowerCase();
    const b = rawB.toLowerCase();
    displayNames.set(a, rawA);
    displayNames.set(b, rawB);
    const hi = dir > 0 ? a : b;
    const lo = dir > 0 ? b : a;
    if (!edgesByDim.has(dim)) edgesByDim.set(dim, new Map());
    const adjMap = edgesByDim.get(dim);
    if (!adjMap.has(hi)) adjMap.set(hi, new Set());
    adjMap.get(hi).add(lo);
  }

  if (!edgesByDim.size || !question) return null;

  const reaches = (adjMap, start, target) => {
    const seen = new Map([[start, [start]]]);
    const q = [start];
    while (q.length) {
      const cur = q.shift();
      for (const nxt of adjMap.get(cur) || []) {
        if (nxt === target) return [...seen.get(cur), nxt];
        if (!seen.has(nxt)) {
          seen.set(nxt, [...seen.get(cur), nxt]);
          q.push(nxt);
        }
      }
    }
    return null;
  };

  const qClean = cleanClause(question);

  // "Who is the tallest/oldest/shortest?"
  let m = qClean.match(/^who\s+(?:is|runs|finished)?\s*(?:the\s+)?(tallest|shortest|oldest|youngest|fastest|slowest|biggest|largest|smallest|heaviest|lightest|highest|lowest|earliest|latest)(?:\s+of\s+all)?$/i);
  if (m) {
    const info = ADJ_POLARITY.get(m[1].toLowerCase());
    if (!info) return null;
    const [dim, dir] = info;
    const adjMap = edgesByDim.get(dim);
    if (!adjMap) return null;
    const nodes = new Set([...adjMap.keys(), ...[...adjMap.values()].flatMap((s) => [...s])]);
    if (dir > 0) {
      const hasIncoming = new Set([...adjMap.values()].flatMap((s) => [...s]));
      const tops = [...nodes].filter((n) => !hasIncoming.has(n));
      if (tops.length === 1) {
        const order = [...nodes].sort((x, y) => (reaches(adjMap, x, y) ? -1 : (reaches(adjMap, y, x) ? 1 : 0)));
        return `${displayNames.get(tops[0])} is the ${m[1].toLowerCase()} (${order.map((n) => displayNames.get(n)).join(' > ')})`;
      }
    } else {
      const bottoms = [...nodes].filter((n) => !(adjMap.get(n)?.size > 0));
      if (bottoms.length === 1) {
        return `${displayNames.get(bottoms[0])} is the ${m[1].toLowerCase()}`;
      }
    }
  }

  // "Is Alice taller than Charlie?"
  m = qClean.match(/^is\s+([A-Z][a-zA-Z0-9_-]{1,24})\s+(taller|shorter|older|younger|faster|slower|bigger|larger|smaller|heavier|lighter|higher|lower|earlier|later)\s+than\s+([A-Z][a-zA-Z0-9_-]{1,24})$/i);
  if (m) {
    const info = ADJ_POLARITY.get(m[2].toLowerCase());
    if (!info) return null;
    const [dim, dir] = info;
    const adjMap = edgesByDim.get(dim);
    if (!adjMap) return null;
    const a = m[1].toLowerCase();
    const b = m[3].toLowerCase();
    const hi = dir > 0 ? a : b;
    const lo = dir > 0 ? b : a;
    const pathHi = reaches(adjMap, hi, lo);
    if (pathHi) {
      return `Yes — by transitivity (${pathHi.map((n) => displayNames.get(n) || n).join(' > ')}), ${m[1]} is ${m[2].toLowerCase()} than ${m[3]}`;
    }
    const pathRev = reaches(adjMap, lo, hi);
    if (pathRev) {
      return `No — the ordering shows the reverse (${pathRev.map((n) => displayNames.get(n) || n).join(' > ')})`;
    }
    return `Cannot determine whether ${m[1]} is ${m[2].toLowerCase()} than ${m[3]} from those comparisons`;
  }

  return null;
}

// =============================================================================
// 3. Propositional Conditional Logic (Modus Ponens / Tollens / Fallacy Detection)
// =============================================================================

function normProp(s) {
  return cleanClause(s)
    .toLowerCase()
    .replace(/^it is (?:true that )?/i, '')
    .replace(/^not the case that /i, 'not ')
    .replace(/\b(?:gets|becomes|became|is|was|are|were)\b/g, 'be')
    .replace(/\s+/g, ' ')
    .trim();
}

function invertProp(prop) {
  if (prop.includes("doesn't ")) return prop.replace("doesn't ", '');
  if (prop.includes("didn't ")) return prop.replace("didn't ", '');
  if (prop.includes('does not ')) return prop.replace('does not ', '');
  if (prop.includes('did not ')) return prop.replace('did not ', '');
  if (prop.includes('is not ')) return prop.replace('is not ', 'is ');
  if (prop.includes("isn't ")) return prop.replace("isn't ", 'is ');
  if (prop.includes('not ')) return prop.replace('not ', '');
  return null;
}

function propsMatchNegated(obs, cond) {
  const nObs = invertProp(obs);
  if (nObs && (nObs === cond || cond.includes(nObs) || nObs.includes(cond))) return true;
  if (obs.includes(' is not ') && cond.includes(' is ')) {
    return obs.replace(' is not ', ' is ') === cond;
  }
  if (obs.includes(' is ') && cond.includes(' is not ')) {
    return obs === cond.replace(' is not ', ' is ');
  }
  if (obs.includes(' does not ') || obs.includes(" doesn't ") || obs.includes(" didn't ") || obs.includes(' did not ')) {
    const stemObs = normProp(obs.replace(/does not |doesn't |did not |didn't /g, ''));
    const stemCond = normProp(cond.replace(/\b(is|was|are)\b/g, '').replace(/(s|es|ed)\b/g, ''));
    const obsWords = stemObs.split(' ').filter((w) => w.length >= 3);
    const condWords = cond.split(' ').filter((w) => w.length >= 3);
    const shared = obsWords.filter((w) => condWords.some((c) => c.startsWith(w.slice(0, 4)) || w.startsWith(c.slice(0, 4))));
    if (shared.length >= Math.max(1, Math.min(obsWords.length, condWords.length) - 1)) return true;
  }
  return false;
}

function propsMatchPositive(obs, cond) {
  if (obs === cond) return true;
  if (obs.length >= 6 && cond.length >= 6 && (obs.includes(cond) || cond.includes(obs))) return true;
  return false;
}

function trySolveConditional(text) {
  const { premises, question } = extractPremisesAndQuestion(text);
  if (!premises.length) return null;

  let ruleP = null;
  let ruleQ = null;
  let rawP = '';
  let rawQ = '';
  const obsList = [];

  for (const pr of premises) {
    const cleanedPr = cleanClause(pr);
    const m = cleanedPr.match(/^if\s+(.+?),\s*(?:then\s+)?(.+)$/i)
      || cleanedPr.match(/^if\s+(.+?)\s+then\s+(.+)$/i);
    if (m) {
      rawP = cleanClause(m[1]);
      rawQ = cleanClause(m[2]);
      ruleP = normProp(rawP);
      ruleQ = normProp(rawQ);
    } else {
      obsList.push(normProp(pr));
    }
  }

  if (!ruleP || !ruleQ || !obsList.length) return null;
  const obs = obsList.join(' ');
  const qLow = String(question || '').toLowerCase();

  if (propsMatchPositive(obs, ruleP)) {
    return `Yes — by Modus Ponens (if "${rawP}" then "${rawQ}", and "${obs}" holds), it follows that ${rawQ}`;
  }
  if (propsMatchNegated(obs, ruleQ)) {
    return `No — by Modus Tollens (since "${rawP}" implies "${rawQ}", and the consequent does not hold: "${obs}"), "${rawP}" cannot be true`;
  }
  if (propsMatchPositive(obs, ruleQ)) {
    return `Not necessarily — concluding "${rawP}" just because "${rawQ}" happened would be the fallacy of affirming the consequent (other causes could produce "${rawQ}")`;
  }
  if (propsMatchNegated(obs, ruleP)) {
    return `Not necessarily — from "${rawP}" being false ("${obs}"), you cannot deduce that "${rawQ}" is false (denying the antecedent fallacy)`;
  }
  if (qLow) {
    return `From "If ${rawP} then ${rawQ}" and "${obs}", the truth value of "${cleanClause(question)}" is indeterminate`;
  }
  return null;
}

// =============================================================================
// 4. Riddles, Exact Letter Counters & Number Sequences
// =============================================================================

function trySolveRiddleOrSequence(text) {
  const clean = String(text ?? '').trim();
  const low = clean.toLowerCase();

  // 4a. "Alice's parents have three daughters: Amy, Jessy, and what's the name of the third daughter?"
  const parentM = clean.match(/^([A-Z][a-z]+)'s\s+(?:parents|mother|father|mom|dad)\s+(?:have|had)\s+.*?(?:third|fourth|fifth|other|last|final|missing)\s+(?:daughter|son|child)/i);
  if (parentM) {
    return `The name is ${parentM[1]} — the question starts by telling you it is ${parentM[1]}'s parents!`;
  }

  // 4b. Race overtaking riddle ("overtake 2nd place" / "pass the person in second place")
  const tokens = low.split(/[^a-z0-9']+/).filter(Boolean);
  const tokSet = new Set(tokens);
  if ((tokSet.has('race') || tokSet.has('running')) && (tokSet.has('overtake') || tokSet.has('pass') || tokSet.has('passed') || tokSet.has('overtook'))) {
    const ord = low.match(/\b(first|1st|second|2nd|third|3rd|fourth|4th|last)\s+(?:place|person|runner)?\b/);
    if (ord) {
      if (ord[1] === 'last') {
        return `You cannot overtake the person in last place — nobody is behind them!`;
      }
      return `You are in ${ord[1]} place — by overtaking the runner who held ${ord[1]} place, you take their spot, not first place.`;
    }
  }

  // 4c. Exact letter/character counting: "How many 'r's are in strawberry?" or "How many r s are in strawberry?"
  const letterM = low.match(/how many\s+['"]?([a-z])['"]?(?:\s*'?s)?\s+(?:letters?\s+)?(?:are\s+)?(?:there\s+)?in\s+(?:the\s+word\s+)?['"]?([a-z]+)['"]?/i);
  if (letterM) {
    const ch = letterM[1];
    const targetWord = letterM[2];
    const count = [...targetWord].filter((c) => c === ch).length;
    return `There ${count === 1 ? 'is' : 'are'} ${count} '${ch}'${count === 1 ? '' : 's'} in "${targetWord}".`;
  }

  // 4d. Palindrome check: "Is racecar a palindrome?"
  const palM = low.match(/is\s+['"]?([a-z0-9\s-]+?)['"]?\s+a\s+palindrome\b/i);
  if (palM) {
    const rawW = palM[1].trim();
    const folded = rawW.replace(/[^a-z0-9]/g, '');
    const rev = [...folded].reverse().join('');
    return folded === rev
      ? `Yes, "${rawW}" is a palindrome — it reads the same forwards and backwards.`
      : `No, "${rawW}" is not a palindrome (backwards it reads "${rev}").`;
  }

  // 4e. Number sequence predictor: "What comes next in 2, 4, 8, 16?"
  if (tokSet.has('next') || tokSet.has('sequence') || tokSet.has('pattern') || tokSet.has('series') || tokSet.has('continue')) {
    const nums = (clean.match(/-?\d+(?:\.\d+)?/g) || []).map(Number).filter(Number.isFinite);
    if (nums.length >= 3) {
      const diffs = nums.slice(1).map((v, i) => v - nums[i]);
      if (diffs.every((d) => d === diffs[0])) {
        const nxt = nums.at(-1) + diffs[0];
        return `The next number is ${nxt} (an arithmetic sequence adding ${diffs[0]} at each step).`;
      }
      if (nums.every((v) => v !== 0)) {
        const ratios = nums.slice(1).map((v, i) => v / nums[i]);
        if (ratios.every((r) => Math.abs(r - ratios[0]) < 1e-6)) {
          const nxt = nums.at(-1) * ratios[0];
          return `The next number is ${nxt} (a geometric sequence multiplying by ${ratios[0]} at each step).`;
        }
      }
      const secondDiffs = diffs.slice(1).map((d, i) => d - diffs[i]);
      if (secondDiffs.length >= 1 && secondDiffs.every((d) => d === secondDiffs[0])) {
        const nxt = nums.at(-1) + diffs.at(-1) + secondDiffs[0];
        return `The next number is ${nxt} (differences increase constantly by ${secondDiffs[0]}).`;
      }
      if (nums.length >= 4 && nums.slice(2).every((v, i) => v === nums[i] + nums[i + 1])) {
        const nxt = nums.at(-1) + nums.at(-2);
        return `The next number is ${nxt} (a Fibonacci-style sequence where each term is the sum of the previous two).`;
      }
    }
  }

  return null;
}

/**
 * Unified entry point for all deterministic logic, deduction, ordering, and challenge solvers.
 */
export function trySolveLogicAndPuzzles(text, session = {}) {
  const riddle = trySolveRiddleOrSequence(text);
  if (riddle) return { kind: 'puzzle', text: riddle, shard: 'utility:logic' };

  const cond = trySolveConditional(text);
  if (cond) return { kind: 'propositional', text: cond, shard: 'utility:logic' };

  const order = trySolveOrdering(text);
  if (order) return { kind: 'ordering', text: order, shard: 'utility:logic' };

  const syl = trySolveSyllogism(text, session);
  if (syl) return { kind: 'syllogism', text: syl, shard: 'utility:logic' };

  return null;
}
