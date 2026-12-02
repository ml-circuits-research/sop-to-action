import { createReadStream, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { createGunzip } from 'node:zlib';
import { attrFirst, parseSop } from '../../../src/core/sop.mjs';
import { createSynthesizer } from '../../../src/runtime/program.mjs';
import { selectSourceSentences } from '../../../src/runtime/source-excerpt.mjs';

const shard = new URL('../../../knowledge/data/enwiki.sop.gz', import.meta.url);
const policyFile = new URL('../../../knowledge/preferences/defaults/article-sources.sop', import.meta.url);
const policy = parseSop(readFileSync(policyFile, 'utf8')).find(({ id }) => id === 'article.excerpt');
const { scope, ...wholeFields } = policy.attrs;
const whole = { ...policy, attrs: wholeFields };
const maximum = Number(attrFirst(policy, 'max_limit'));

function increment(counts, key) {
  counts[key] = (counts[key] ?? 0) + 1;
}

function verifySpans(record, spans) {
  const text = attrFirst(record, 'value');
  const opening = text.trimStart().split(/\r?\n[^\S\r\n]*\r?\n/u, 1)[0];
  const start = text.length - text.trimStart().length;
  return spans.every(span => span.start >= start && span.end <= start + opening.length
    && text.slice(span.start, span.end) === span.text);
}

const audit = { records: 0, whole: {}, lead: {}, twoSentences: 0, turns: [], outcomes: {}, offsetErrors: 0 };
const sample = [];
const lines = createInterface({ input: createReadStream(shard).pipe(createGunzip()) });
for await (const row of lines) {
  const [record] = parseSop(row);
  const text = attrFirst(record, 'value');
  const original = selectSourceSentences(text, 1, maximum, whole);
  const opening = selectSourceSentences(text, 1, maximum, policy);
  increment(audit.whole, original.status);
  increment(audit.lead, opening.status);
  audit.records++;
  if (opening.chosen?.length === 2) audit.twoSentences++;
  if (!verifySpans(record, opening.chosen ?? [])) audit.offsetErrors++;
  if (sample.length < 24) sample.push(record);
}

const app = await createSynthesizer();
try {
  for (const record of sample) {
    const label = attrFirst(record, 'label');
    const turn = await app.createSession().turn('Write a summary on Wikipedia article about ' + label);
    const goal = turn.circuit.byType('plan.article_summary')[0];
    const outcome = turn.meta.status;
    const unverified = turn.circuit.byType('plan.article_title_unverified')[0];
    const query = turn.circuit.get(attrFirst(turn.circuit.get(attrFirst(unverified, 'check')), 'query'));
    const spans = turn.circuit.byType('cnl.source_span');
    const sourceMatches = spans.every(span => attrFirst(span, 'source') === record.id);
    const exactOffsets = verifySpans(record, spans.map(span => ({
      start: Number(attrFirst(span, 'start')),
      end: Number(attrFirst(span, 'end')),
      text: attrFirst(span, 'text'),
    })));
    if (outcome === 'article_summary_lead' && (!spans.length || !sourceMatches || !exactOffsets)) audit.offsetErrors++;
    const firstFailure = outcome === 'article_summary_lead' ? null
      : turn.meta.nluStatus !== 'ok' ? 'admission'
        : unverified ? 'syntax_to_plan:title_alignment'
          : !goal ? 'syntax_to_plan' : 'retrieval_or_excerpt';
    audit.turns.push({ label, outcome, firstFailure, groundedTitle: attrFirst(goal, 'label') ?? null, proposedTitle: attrFirst(query, 'text') ?? null, spans: spans.length });
    increment(audit.outcomes, outcome);
  }
  for (const [key, suffix] of [['alliariaProbe', ''], ['alliariaNatural', ',']]) {
    const target = await app.createSession().turn('Write a summary on Wikipedia article about Alliaria petiolata' + suffix);
    audit[key] = { outcome: target.meta.status, groundedTitle: attrFirst(target.circuit.byType('plan.article_summary')[0], 'label'),
      articleInvocation: target.circuit.byType('tool.article_summary').length };
  }
} finally {
  await app.close();
}

console.log(JSON.stringify(audit, null, 2));
if (audit.offsetErrors) process.exitCode = 1;
