const ABBREVS = new Set(['dr.', 'mr.', 'ms.', 'mrs.', 'prof.', 'st.', 'jr.', 'sr.', 'inc.', 'vs.', 'u.s.', 'e.g.', 'i.e.', 'etc.']);

function isDigitChar(ch) {
  const c = ch ? ch.charCodeAt(0) : 0;
  return c >= 48 && c <= 57;
}

/**
 * Pure character-loop multi-sentence splitter (zero regexes) preserving decimals (1.10)
 * and common abbreviations (Dr., Mr., U.S., Inc.) for dynamic paragraph/discourse parsing.
 */
export function splitSentencesClean(text, {
  abbreviations = ABBREVS, sentenceBreaks = '.!?;', decimalBreak = '.', unspacedBreaks = ';', closingCharacters = '',
} = {}) {
  const s = String(text ?? '').trim();
  if (!s) return [];
  const out = [];
  let start = 0;

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\n') {
      const piece = s.slice(start, i).trim();
      if (piece) out.push(piece);
      start = i + 1;
      continue;
    }
    if (sentenceBreaks.includes(ch)) {
      if (ch === decimalBreak && isDigitChar(s[i - 1]) && isDigitChar(s[i + 1])) continue;
      if (abbreviations.size) {
        let j = i - 1;
        while (j >= start && s[j] !== ' ' && s[j] !== '\t') j--;
        const lastWord = s.slice(j + 1, i + 1).toLowerCase();
        if (abbreviations.has(lastWord)) continue;
      }
      let end = i + 1;
      while (end < s.length && closingCharacters.includes(s[end])) end++;
      const nextCh = s[end];
      if (end > i + 1) {
        // A lowercase attribution or continuation stays with the quotation.
        let nextWord = end;
        while (s[nextWord] === ' ' || s[nextWord] === '\t') nextWord++;
        if (s[nextWord] && s[nextWord] !== s[nextWord].toUpperCase()) continue;
      }
      if (!nextCh || nextCh === ' ' || nextCh === '\n' || nextCh === '\t' || unspacedBreaks.includes(ch)) {
        const piece = s.slice(start, end).trim();
        if (piece) out.push(piece);
        start = end;
        i = end - 1;
      }
    }
  }
  const tail = s.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}
