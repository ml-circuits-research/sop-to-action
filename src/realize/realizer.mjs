import { readFileSync } from 'node:fs';
import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';

function capFirst(s) {
  const clean = String(s ?? '').trim();
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : '';
}

function endSentence(s) {
  const clean = String(s ?? '').trim();
  if (!clean) return '';
  return '.!?'.includes(clean.at(-1)) ? clean : `${clean}.`;
}

function stripTrailingDot(s) {
  const t = String(s ?? '').trim();
  return t.endsWith('.') ? t.slice(0, -1) : t;
}

/** Lowercase sentence lead word unless it is a multi-word title token (e.g., "A minor") or a proper entity in KnowledgeCatalog. */
export function lowerLeadUnlessProper(s, catalog = null) {
  const t = stripTrailingDot(s);
  if (!t) return '';
  const firstWord = t.split(' ', 1)[0];
  if (firstWord.length < 2) return t;
  const c0 = firstWord.charCodeAt(0);
  const c1 = firstWord.charCodeAt(1);
  if (!(c0 >= 65 && c0 <= 90 && c1 >= 97 && c1 <= 122)) return t;
  if (catalog?.isProperEntityName?.(firstWord)) return t;
  return t.charAt(0).toLowerCase() + t.slice(1);
}

/** Move attributes the realizer owns; every other attribute of a move wire is a template slot. */
const RESERVED_MOVE_ATTRS = new Set(['order', 'move', 'finding', 'pattern']);

/**
 * True when a finding's text is already final prose: its `source_wire` names the discourse.pattern
 * that realized it (policy moves, `memory.confirm_last`, `episodic.teach`). Such a finding is
 * emitted verbatim instead of being fed through a pattern again.
 */
function isPreRealized(finding) {
  return String(attrFirst(finding, 'source_wire', '')).startsWith('discourse:');
}

function formatList(items) {
  const arr = items.filter(Boolean);
  if (!arr.length) return '';
  if (arr.length === 1) return arr[0];
  return `${arr.slice(0, -1).join(', ')} and ${arr.at(-1)}`;
}

/** Plain whitespace token count of the first word, without regexes. */
function firstWord(s) {
  const t = stripTrailingDot(String(s ?? '').trim());
  if (!t) return '';
  const sp = t.indexOf(' ');
  return sp < 0 ? t : t.slice(0, sp);
}

/**
 * The crisp answer token carried by a solve.finding, or '' when it has none.
 * Reads the wire's own attributes (verdict for yes/no questions, a short val for
 * counts/names) so no English phrasing is baked into the code.
 */
export function answerTokenFor(finding) {
  if (!finding) return '';
  const verdict = String(attrFirst(finding, 'verdict', '')).trim();
  if (verdict) return capFirst(verdict);
  const val = String(attrFirst(finding, 'val', '')).trim();
  if (val && !val.includes(' ') && val.length <= 16) return capFirst(val);
  return '';
}

export function numericAnswerToken(finding) {
  const value = String(attrFirst(finding, 'val', '')).trim();
  if (!value || !Number.isFinite(Number(value))) return '';
  return [...value].every((char) => (char >= '0' && char <= '9') || '+-.eE'.includes(char)) ? value : '';
}

const wordSegments = new Intl.Segmenter('en', { granularity: 'word' });
const graphemeSegments = new Intl.Segmenter('en', { granularity: 'grapheme' });

function isSingleWord(value) {
  const parts = value.replaceAll('’', "'").replaceAll('-', "'").split("'");
  return parts.every((part) => {
    const segments = [...wordSegments.segment(part)];
    if (segments.length !== 1 || !segments[0].isWordLike) return false;
    // Unicode word boundaries can group punctuation inside a word-like segment (e.g. a hostname).
    // Each grapheme within a component must itself be word-like.
    return [...graphemeSegments.segment(part)]
      .every(({ segment }) => wordSegments.segment(segment).containing(0)?.isWordLike);
  });
}

export function oneWordAnswerToken(finding) {
  const verdict = String(attrFirst(finding, 'verdict', '')).trim();
  if (verdict === 'yes' || verdict === 'no') return capFirst(verdict);
  if (verdict) return '';
  const value = String(attrFirst(finding, 'val', '')).trim();
  return numericAnswerToken(finding) || (isSingleWord(value) ? value : '');
}

/**
 * Discourse realizer: turns discourse.move wires into English using the discourse.pattern
 * data wires (weights, `tone`, `when` conditions) instead of a fixed per-move JS switch
 * of hardcoded strings. Unknown moves fall back to their own finding/move text.
 */
export class DiscourseRealizer {
  constructor(patternFiles = []) {
    this.patterns = new Map(); // move -> [{ id, move, weight, text, tone, when }]
    this.byId = new Map(); // pattern id -> entry
    for (const file of patternFiles) {
      const wires = parseSop(readFileSync(file, 'utf8'));
      for (const w of wires) {
        if (w.type !== 'discourse.pattern') continue;
        const move = attrFirst(w, 'move');
        const entry = {
          id: w.id,
          move,
          weight: Number(attrFirst(w, 'weight', 1)),
          text: attrFirst(w, 'text', ''),
          tone: attrFirst(w, 'tone', null),
          when: attrFirst(w, 'when', null),
        };
        if (!this.patterns.has(move)) this.patterns.set(move, []);
        this.patterns.get(move).push(entry);
        this.byId.set(entry.id, entry);
      }
    }
  }

  /**
   * The pattern a move wire already pinned (`pattern=d.greet.4`), when it exists and belongs to the
   * move. A caller that rendered the text before writing the wire (an intent-driven policy move, a
   * capability op) pins its choice here so realization reproduces exactly the text it published.
   */
  pinnedPattern(moveWire, move) {
    const id = attrFirst(moveWire, 'pattern', '');
    const entry = id ? this.byId.get(id) : null;
    return entry && entry.move === move ? entry : null;
  }

  /** 0 = preferred tone, 1 = neutral/unspecified, 2 = other tone. */
  _toneTier(pattern, tone) {
    if (!tone) return 1;
    if (pattern.tone === tone) return 0;
    if (!pattern.tone || pattern.tone === 'neutral') return 1;
    return 2;
  }

  /**
   * Public data-pattern lookup for strategies that compose their own candidate text:
   * the SAME pattern store realize() renders from (knowledge/rules/discourse/patterns.sop).
   */
  patternFor(move, { conditions = [], tone = null, rng = null, used = null } = {}) {
    return this._pickPattern(move, { conditions, tone, rng, used });
  }

  /**
   * Pick a pattern for `move`. `conditions` lists the satisfied condition names in decreasing
   * specificity, so `when=name_and_likes` wins over `when=has_name` when both hold.
   */
  _pickPattern(move, { rng = null, used = null, conditions = [], tone = null } = {}) {
    const list = this.patterns.get(move);
    if (!list?.length) return null;

    const tiered = [];
    for (const p of list) {
      if (p.when) {
        const idx = conditions.indexOf(p.when);
        if (idx < 0) continue;
        tiered.push({ p, cond: idx });
      } else {
        tiered.push({ p, cond: conditions.length });
      }
    }
    if (!tiered.length) return null;

    const bestCond = Math.min(...tiered.map((t) => t.cond));
    let pool = tiered.filter((t) => t.cond === bestCond).map((t) => t.p);

    if (used) {
      const fresh = pool.filter((p) => !used.has(p.id));
      if (fresh.length) pool = fresh;
      else if (used.size) {
        // Every variant is inside the rotation window: rotate by recency instead of picking at
        // random, so the wording used longest ago comes back first (`used` keeps insertion order —
        // oldest first, so the LOWEST rank is the least recently used). Consecutive turns then
        // differ even when the store is small.
        const order = [...used];
        const rank = (p) => {
          const idx = order.indexOf(p.id);
          return idx < 0 ? -1 : idx;
        };
        const oldest = Math.min(...pool.filter((p) => rank(p) >= 0).map(rank));
        const candidates = pool.filter((p) => rank(p) === oldest);
        if (candidates.length) pool = candidates;
      }
    }
    const bestTone = Math.min(...pool.map((p) => this._toneTier(p, tone)));
    pool = pool.filter((p) => this._toneTier(p, tone) === bestTone);

    const chosen = (rng ? rng.pickWeighted(pool, (p) => p.weight) : null) || pool[0];
    if (chosen && used) used.add(chosen.id);
    return chosen;
  }

  /**
   * The slot values a data-only move offers its pattern template: the move wire's own attributes
   * (except the ones the realizer owns) overlaid by the attributes of the findings it references.
   * `fact`/`text` are the finding texts, so a pattern can write `{fact}` without knowing which
   * strategy produced the wire.
   */
  _slots(moveWire, findings) {
    const slots = {};
    for (const key of Object.keys(moveWire.attrs || {})) {
      if (RESERVED_MOVE_ATTRS.has(key)) continue;
      slots[key] = attrFirst(moveWire, key, '');
    }
    for (const f of findings) {
      for (const key of Object.keys(f.attrs || {})) {
        if (key === 'text' || slots[key] !== undefined) continue;
        slots[key] = attrFirst(f, key, '');
      }
    }
    const texts = findings.map((f) => attrFirst(f, 'text', '')).filter(Boolean);
    if (texts.length && slots.fact === undefined) slots.fact = texts[0];
    if (texts.length && slots.text === undefined) slots.text = texts.join('; ');
    return slots;
  }

  _fill(template, slots) {
    let out = template;
    for (const [key, val] of Object.entries(slots)) {
      out = out.replaceAll(`{${key}}`, String(val ?? ''));
    }
    return out.replaceAll(' !', '!');
  }

  /**
   * Realize the ordered discourse.move wires into one reply text.
   * Returns { text, sentences, uses } where `uses` records the discourse.pattern id picked
   * for each move (provenance written back by the chat.reply op).
   */
  realize({ circuit, moveWires, session, rng, catalog = null, prefs = null, discipline = 'normal', maxSentences = null, recentPatterns = null }) {
    const sentences = [];
    const protectedSentences = [];
    const uses = [];
    // Pattern rotation: the patterns the last turns already used are tried last, so two
    // consecutive greetings (or citations) never come out in the same wording. The window is
    // preference data (`pref.rotate_patterns`), passed in by the caller that reads the session.
    const usedPatterns = new Set(recentPatterns || []);
    const tone = prefs?.tone || null;
    const finalDiscipline = discipline === 'final';
    // A verbatim artifact reply (or any reply whose resolved constraint asks for the source
    // layout) is realized line by line: no capitalization, no added period, newlines kept.
    const preserveLayout = Boolean(prefs?.preserveLayout)
      || prefs?.outputDiscipline === 'verbatim_artifact';
    const ordered = [...moveWires].sort((a, b) => Number(attrFirst(a, 'order', 0)) - Number(attrFirst(b, 'order', 0)));
    const answersUserIdentity = ordered.some((move) => attrFirst(move, 'move') === 'answer_primary'
      && attrValues(move, 'finding').some((id) => attrFirst(circuit.get(id), 'attr') === 'user_identity'));

    const pick = (move, conditions = [], moveWire = null) => {
      // A move that arrives with its pattern already chosen (an intent-driven policy move, a
      // capability op) is realized with THAT template: the text published to the circuit and the
      // text realized from it must be the same string, and the recorded provenance must be the
      // pattern that actually produced it.
      const pinned = moveWire ? this.pinnedPattern(moveWire, move) : null;
      if (pinned) return pinned;
      const p = this._pickPattern(move, { rng, used: usedPatterns, conditions, tone });
      return p;
    };

    for (const mw of ordered) {
      const move = attrFirst(mw, 'move');
      const findings = attrValues(mw, 'finding').map((id) => circuit.get(id)).filter(Boolean);
      const record = (pattern) => {
        if (pattern) uses.push({ move: mw.id, moveName: move, pattern: pattern.id });
      };

      if (move === 'answer_number') {
        const token = numericAnswerToken(findings[0]);
        if (token) sentences.push(token);
      } else if (move === 'answer_word') {
        const token = oneWordAnswerToken(findings[0]);
        if (token) sentences.push(token);
      } else if (move === 'emit_artifact') {
        // The artifact a request tool published IS the reply: every line verbatim (an outline or
        // an extraction is one wire per line, ordered by the move), no pattern, no rewriting.
        for (const f of findings) {
          const t = attrFirst(f, 'text', '');
          if (String(t ?? '').trim()) sentences.push(String(t).trim());
        }
      } else if (move === 'greet') {
        const hasName = Boolean(session.userName);
        const pattern = pick('greet', hasName ? ['has_name'] : ['no_name'], mw);
        record(pattern);
        const tpl = pattern?.text || 'Hi! Great to chat with you.';
        sentences.push(endSentence(this._fill(tpl, { user_prefix: hasName ? ` ${session.userName}` : '' })));
      } else if (move === 'ack_remember') {
        const nameF = findings.find((f) => attrFirst(f, 'attr') === 'name');
        const likeFs = findings.filter((f) => attrFirst(f, 'attr') === 'likes');
        const userName = nameF ? attrFirst(nameF, 'val') : session.userName;
        const likes = likeFs.map((f) => attrFirst(f, 'val')).filter(Boolean);
        if (nameF && answersUserIdentity && !likes.length) continue;
        const conditions = likes.length
          ? (userName ? ['name_and_likes', 'has_name'] : ['name_and_likes'])
          : (userName ? ['has_name'] : []);
        const previousName = nameF && circuit.byType('mem.fact')
          .find((fact) => attrFirst(fact, 'key') === 'user_name');
        const previousValue = attrFirst(previousName, 'val', '');
        if (previousValue && userName && !likes.length) {
          conditions.unshift(previousValue.normalize().toLowerCase() === userName.normalize().toLowerCase()
            ? 'name_restatement' : 'name_correction');
        }
        const pattern = pick('ack_remember', conditions, mw);
        record(pattern);
        if (pattern && likes.length) {
          sentences.push(endSentence(this._fill(pattern.text, {
            user_comma: userName ? `, ${userName}` : '',
            user_name: userName || '',
            likes_list: formatList(likes),
          })));
        } else if (pattern && userName) {
          const acknowledgement = endSentence(this._fill(pattern.text, { user_name: userName }));
          sentences.push(acknowledgement);
          if (nameF) protectedSentences.push(acknowledgement);
        }
      } else if (move === 'honest_unknown') {
        const texts = findings.map((f) => attrFirst(f, 'text')).filter(Boolean);
        if (texts.length) sentences.push(endSentence(capFirst(texts.join('; '))));
      } else if (move === 'partial_missing') {
        const texts = findings.map((f) => attrFirst(f, 'text')).filter(Boolean);
        const pattern = pick('partial_missing', ['epistemic_hedge'], mw);
        record(pattern);
        if (texts.length) {
          sentences.push(endSentence(this._fill(pattern?.text || 'To be honest, {text}.', { text: texts.join(' and ') })));
        }
      } else if (move === 'answer_primary') {
        const withText = findings.filter((f) => String(attrFirst(f, 'text', '')).trim());
        if (finalDiscipline) {
          const first = withText[0];
          if (!first) {
            const pattern = pick('final_unknown', ['epistemic_hedge'], mw);
            record(pattern);
            sentences.push(endSentence(pattern?.text || "I don't have a verified answer to that one."));
          } else {
            const text = capFirst(stripTrailingDot(attrFirst(first, 'text')));
            const token = answerTokenFor(first);
            const leads = token && firstWord(text).toLowerCase() === token.toLowerCase();
            if (!token || leads) {
              sentences.push(endSentence(text));
            } else {
              const clause = lowerLeadUnlessProper(text, catalog);
              const pattern = pick('answer_token', clause ? [] : ['token_only'], mw);
              record(pattern);
              sentences.push(endSentence(this._fill(pattern?.text || '{answer} — {clause}.', { answer: token, clause })));
            }
          }
        } else {
          for (const f of withText) sentences.push(endSentence(capFirst(attrFirst(f, 'text'))));
        }
      } else if (move === 'answer_bridge') {
        for (const f of findings) {
          const t = attrFirst(f, 'text', '');
          if (t) sentences.push(endSentence(capFirst(t)));
        }
      } else if (move === 'serendipity_hook') {
        for (const f of findings) {
          const factText = attrFirst(f, 'text', '');
          if (!factText) continue;
          const pattern = pick('serendipity_hook', [], mw);
          record(pattern);
          const normalizedFact = lowerLeadUnlessProper(factText, catalog);
          sentences.push(endSentence(capFirst(this._fill(pattern?.text || '{fact}', { fact: normalizedFact }))));
        }
      } else if (move === 'memory_bridge') {
        const f = findings[0];
        if (f) {
          const pattern = pick('memory_bridge', [], mw);
          record(pattern);
          const filled = this._fill(pattern?.text || 'Since you like {memory_topic}, {fact}.', {
            memory_topic: attrFirst(f, 'other', 'that'),
            fact: stripTrailingDot(attrFirst(f, 'text', '')),
          });
          sentences.push(endSentence(filled));
        }
      } else if (move === 'followup') {
        if (finalDiscipline) continue;
        const topic = attrFirst(mw, 'topic', '');
        const pattern = pick('followup', topic ? ['topic_available'] : [], mw);
        record(pattern);
        sentences.push(endSentence(this._fill(pattern?.text || 'What should we take on next?', { topic })));
      } else if (move === 'final_unknown') {
        const pattern = pick('final_unknown', ['epistemic_hedge'], mw);
        record(pattern);
        sentences.push(endSentence(pattern?.text || "I don't have a verified answer to that one."));
      } else {
        // Generic, data-only realization: any move that has a discourse.pattern is rendered from
        // its template, slots filled from the move wire and the findings it references. A move
        // without a pattern falls back to its findings' (or its own) text, never dropped.
        //
        // A finding whose `source_wire` already names a discourse.pattern was realized by that
        // pattern before it reached the circuit (a policy move, `memory.confirm_last`). Its text is
        // final prose, so it is emitted verbatim: filling the template again would prepend the
        // pattern twice ("Yes — Yes — …").
        const rawFindings = findings.filter((f) => !isPreRealized(f));
        for (const f of findings.filter(isPreRealized)) {
          const t = attrFirst(f, 'text', '');
          if (String(t).trim()) sentences.push(endSentence(capFirst(t)));
        }
        if (rawFindings.length || !findings.length) {
          const pattern = pick(move, [], mw);
          if (pattern) {
            record(pattern);
            const slots = this._slots(mw, rawFindings);
            sentences.push(endSentence(capFirst(this._fill(pattern.text, slots))));
          } else {
            const texts = rawFindings.map((f) => attrFirst(f, 'text', '')).filter(Boolean);
            const own = attrFirst(mw, 'text', '');
            const raw = texts.length ? texts.join('; ') : own;
            if (raw) sentences.push(endSentence(capFirst(raw)));
          }
        }
      }
    }

    let kept = sentences.filter(Boolean);
    if (finalDiscipline && kept.length > 2) kept = kept.slice(0, 2);
    // An artifact owns its own length (the tool applied the resolved budget), and truncating a
    // laid-out reply by sentence would cut the lines apart.
    if (!preserveLayout && Number.isFinite(maxSentences) && maxSentences > 0 && kept.length > maxSentences) {
      kept = kept.slice(0, maxSentences);
    }
    const text = preserveLayout
      ? kept.join('\n').trim()
      : kept.join(' ').split(' ').filter(Boolean).join(' ').trim();
    return { text, sentences: kept, uses, protectedSentences };
  }
}
