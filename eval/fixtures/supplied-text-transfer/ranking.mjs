import { segmentTextSpans } from '../../../src/runtime/extract.mjs';
import { runExtractTool } from '../extractive-transfer/ranking.mjs';
import { content } from './oracle.mjs';
import { goldDigest, rows } from './panel.mjs';

const arms = ['installed', 'sourceOrder', 'textRank'];
const limits = { one: 1, two: 2 };
const summaries = rows.filter(row => row.family === 'summary');

const results = summaries.map(row => {
  const count = row.request?.match(/\b(one|two)(?:-|\s+)sentences?\b/iu)?.[1]?.toLowerCase();
  const limit = limits[count];
  if (!limit) return { id: row.id, unscored: 'no explicit sentence budget' };
  const source = segmentTextSpans(row.source, { maxChars: 15000, maxSentences: 160 });
  const attainable = source.status === 'ready' && row.expected.every(fact => source.spans.some(({ text }) => text === fact))
    && row.expected.length === limit && content(row, row.expected.join(' '));
  if (!attainable) return { id: row.id, unscored: 'required facts do not fit the extractive budget' };
  const input = { id: row.id, directive: row.request, separator: '\n', sentences: [row.source] };
  return {
    id: row.id, limit, attainable,
    ...Object.fromEntries(arms.map(arm => {
      const { status, value } = runExtractTool(input, arm, 'exact', limit);
      return [arm, { status, correct: status === 'extract_found' && content(row, value) }];
    })),
  };
});

const scored = results.filter(row => !row.unscored);
const counts = Object.fromEntries(arms.map(arm => [arm, scored.filter(row => row[arm].correct).length]));
console.log(JSON.stringify({ goldDigest, total: summaries.length, scorable: scored.length,
  unscored: summaries.length - scored.length, counts, results }, null, 2));
