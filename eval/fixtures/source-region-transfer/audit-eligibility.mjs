import { readPool } from '../../external/sample.mjs';

const quote = '(?:"[^"“”\\r\\n]*"|“[^"“”\\r\\n]*”)';
const tail = '(?:[.!?]\\s+(?:(?:answer|reply|respond)\\s+(?:with|in)|give)\\s+(?:only|just)\\s+(?:the\\s+)?(?:result|number))?[.!?]?';
const closed = {
  count: new RegExp('^\\s*(?:please\\s+)?count\\s+(?:occurrences\\s+of\\s+)?' + quote + '\\s+in\\s+' + quote + tail + '\\s*$', 'iu'),
  repeat: new RegExp('^\\s*(?:please\\s+)?repeat(?:\\s+after\\s+me)?(?:\\s*:\\s*|\\s+)' + quote + tail + '\\s*$', 'iu'),
  reverse: new RegExp('^\\s*(?:please\\s+)?reverse(?:\\s+the\\s+text)?(?:\\s*:\\s*|\\s+)' + quote + tail + '\\s*$', 'iu'),
};
const loose = text => /^\s*(?:please\s+)?(?:count|repeat|reverse)(?:\s|:)/iu.test(text) && /[“"]/u.test(text);
const result = Object.fromEntries(['wildchat-1m', 'wildbench-100'].map(pool => {
  const { cases, manifestDigest } = readPool(pool);
  const hits = { count: 0, repeat: 0, reverse: 0, looseHeadWithQuote: 0 };
  let turns = 0;
  for (const entry of cases) {
    for (const text of entry.turns) {
      turns++;
      if (loose(text)) hits.looseHeadWithQuote++;
      for (const [mode, form] of Object.entries(closed)) {
        if (form.test(text)) hits[mode]++;
      }
    }
  }
  return [pool, { manifestDigest, turns, ...hits }];
}));
console.log(JSON.stringify(result, null, 2));
