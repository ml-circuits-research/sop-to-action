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

function formatList(items) {
  const arr = items.filter(Boolean);
  if (!arr.length) return '';
  if (arr.length === 1) return arr[0];
  return `${arr.slice(0, -1).join(', ')} and ${arr.at(-1)}`;
}

/**
 * Discourse realizer combining SOP Lang discourse.pattern wires with natural English smoothing.
 */
export class DiscourseRealizer {
  constructor(patternFiles = []) {
    this.patterns = new Map(); // move -> [{ weight, text }]
    for (const file of patternFiles) {
      const wires = parseSop(readFileSync(file, 'utf8'));
      for (const w of wires) {
        if (w.type !== 'discourse.pattern') continue;
        const move = attrFirst(w, 'move');
        const weight = Number(attrFirst(w, 'weight', 1));
        const text = attrFirst(w, 'text', '');
        if (!this.patterns.has(move)) this.patterns.set(move, []);
        this.patterns.get(move).push({ weight, text });
      }
    }
  }

  _pickPattern(move, rng, used = null) {
    const list = this.patterns.get(move);
    if (!list?.length) return null;
    const fresh = used ? list.filter((x) => !used.has(x.text)) : list;
    const pool = fresh.length ? fresh : list;
    const chosen = rng.pickWeighted(pool, (x) => x.weight)?.text || null;
    if (chosen && used) used.add(chosen);
    return chosen;
  }

  realize({ circuit, moveWires, session, rng, catalog = null }) {
    const sentences = [];
    const usedPatterns = new Set();
    const ordered = [...moveWires].sort((a, b) => Number(attrFirst(a, 'order', 0)) - Number(attrFirst(b, 'order', 0)));

    for (const mw of ordered) {
      const move = attrFirst(mw, 'move');
      const findings = attrValues(mw, 'finding').map((id) => circuit.get(id)).filter(Boolean);

      if (move === 'greet') {
        const tpl = this._pickPattern('greet', rng) || 'Hi! Great to chat with you.';
        const userPrefix = session.userName ? ` ${session.userName}` : '';
        sentences.push(endSentence(tpl.replace('{user_prefix}', userPrefix).replaceAll(' !', '!')));
      } else if (move === 'ack_remember') {
        const nameF = findings.find((f) => attrFirst(f, 'attr') === 'name');
        const likeFs = findings.filter((f) => attrFirst(f, 'attr') === 'likes');
        const userName = nameF ? attrFirst(nameF, 'val') : session.userName;
        const likes = likeFs.map((f) => attrFirst(f, 'val'));
        if (likes.length) {
          const tpl = this._pickPattern('ack_remember', rng) || 'Nice to meet you{user_comma} — I will remember {likes_list}.';
          const filled = tpl
            .replace('{user_comma}', userName ? `, ${userName}` : '')
            .replace('{likes_list}', formatList(likes));
          sentences.push(endSentence(filled));
        } else if (userName) {
          sentences.push(`Nice to meet you, ${userName}!`);
        }
      } else if (move === 'honest_unknown') {
        const texts = findings.map((f) => attrFirst(f, 'text'));
        sentences.push(endSentence(capFirst(texts.join('; '))));
      } else if (move === 'partial_missing') {
        const texts = findings.map((f) => attrFirst(f, 'text'));
        sentences.push(endSentence(`To be honest, ${texts.join(' and ')}`));
      } else if (move === 'answer_primary') {
        const grouped = findings.map((f) => capFirst(attrFirst(f, 'text'))).filter(Boolean);
        for (const g of grouped) sentences.push(endSentence(g));
      } else if (move === 'answer_bridge') {
        for (const f of findings) {
          sentences.push(endSentence(capFirst(attrFirst(f, 'text'))));
        }
      } else if (move === 'serendipity_hook') {
        for (const f of findings) {
          const factText = attrFirst(f, 'text', '');
          const tpl = this._pickPattern('serendipity_hook', rng, usedPatterns) || 'Speaking of that, {fact}.';
          const normalizedFact = lowerLeadUnlessProper(factText, catalog);
          sentences.push(endSentence(tpl.replace('{fact}', normalizedFact)));
        }
      } else if (move === 'memory_bridge') {
        const f = findings[0];
        if (f) {
          const tpl = this._pickPattern('memory_bridge', rng) || 'Since you like {memory_topic}, {fact}.';
          const filled = tpl
            .replace('{memory_topic}', attrFirst(f, 'other', 'that'))
            .replace('{fact}', stripTrailingDot(attrFirst(f, 'text', '')));
          sentences.push(endSentence(filled));
        }
      } else if (move === 'followup') {
        const topic = attrFirst(mw, 'topic', '');
        const tpl = this._pickPattern('followup', rng) || 'Would you like to explore {topic} next?';
        sentences.push(tpl.replace('{topic}', topic));
      }
    }

    return sentences.filter(Boolean).join(' ').split(' ').filter(Boolean).join(' ').trim();
  }
}
