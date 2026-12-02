/** A conservative text check for catalog leads that can be presented without their article. */
export function isStandaloneFact(text) {
  const sentence = String(text ?? '').trim();
  return /[.]$/.test(sentence)
    && !/[:;,–—-]\s*\.+$|\.{2,}$/u.test(sentence)
    && !/\b(?:may refer to|can refer to|disambiguation page)\b/iu.test(sentence)
    && !/^(?:it|they|this|these|those|such|see|for)\b/iu.test(sentence)
    && sentence.split(/\s+/u).length >= 4;
}
