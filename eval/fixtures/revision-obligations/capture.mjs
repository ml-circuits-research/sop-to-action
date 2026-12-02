import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { panel as rows, digest } from './panel.mjs';

const { values } = parseArgs({ options: {
  runtime: { type: 'string', default: '.' },
  sqlite: { type: 'string', default: 'knowledge/data/browser.sqlite' },
  controlled: { type: 'boolean' },
  replay: { type: 'string' },
} });
const load = path => import(pathToFileURL(resolve(values.runtime, path)));
const { createSynthesizer } = await load('src/index.mjs');
const { sourceEnvelope } = await load('src/nlu/source-envelope.mjs');
const replay = values.replay && JSON.parse(readFileSync(values.replay));
if (replay && replay.digest !== digest) throw new Error('Replay panel mismatch');
const quote = JSON.stringify;
const clause = (id, form, verb, complement, modifier = '') => '@' + id + ' syntax.clause form=' + form
  + ' verb=' + quote(verb) + ' complement=$' + complement + (modifier ? ' modifier=' + quote(modifier) : '');
const nominal = (id, phrase) => {
  const words = phrase.split(' ');
  const head = words.pop();
  return '@' + id + ' syntax.nominal head=' + quote(head) + words.map(word => ' dependent=' + quote(word)).join('');
};
const relation = (id, from, to, marker) => '@' + id + ' syntax.relation from=$' + from + ' to=$' + to
  + (marker ? ' marker=' + quote(marker) : '');

function draftSyntax(row) {
  if (row.control) return undefined;
  const syntax = [
    clause('directive', 'imperative', row.draft.split(' ')[0], 'document'),
    nominal('document', row.formal ? 'a formal email' : row.kind === 'email' ? 'an email' : 'a ' + row.kind),
    nominal('recipient', row.recipient),
    relation('address', 'document', 'recipient', 'to'),
  ];
  if (row.nominals) syntax.push(
    relation('purpose', 'document', 'request'),
    clause('request', 'nonfinite', 'requesting', 'n0'),
    ...row.nominals.map((phrase, i) => nominal('n' + i, phrase)),
    ...row.markers.map((marker, i) => relation('q' + i, 'n' + i, 'n' + (i + 1), marker)),
  );
  return syntax.join('\n');
}

function revisionSyntax(spec) {
  const syntax = [
    clause('directive', 'imperative', spec.comparative ? 'Make' : 'Shorten', 'target', spec.comparative ? 'shorter' : ''),
    nominal('target', spec.target),
  ];
  if (spec.sentences) syntax.push(
    nominal('count', spec.sentences === 1 ? 'one sentence' : 'two sentences'),
    relation('limit', 'directive', 'count', 'to'),
  );
  if (spec.extra) syntax.push(
    '@coord syntax.coordination conjunction="and" conjunct=$directive conjunct=$translation',
    clause('translation', 'imperative', 'translate', 'translated'),
    nominal('translated', 'it'),
    nominal('language', spec.extra),
    relation('destination', 'translation', 'language', 'into'),
  );
  return syntax.join('\n');
}

const controlled = new Map(rows.filter(row => !row.control).flatMap(row => [
  [row.draft, draftSyntax(row)],
  ...row.revisions.map(spec => [spec.text, revisionSyntax(spec)]),
]));
const frozen = replay && new Map(replay.cases.flatMap(item => item.turns.map(turn => [turn.text, turn])));
const app = await createSynthesizer({
  sqlitePath: resolve(values.sqlite), nluStrategy: 'brainvss',
  ...(values.controlled || replay ? { nluReader: {
    name: values.controlled ? 'controlled-syntax' : 'frozen-live-syntax',
    parse(text) {
      const old = frozen?.get(text);
      const admission = old ? old.admission : sourceEnvelope(text);
      const sop = values.controlled ? controlled.get(text) ?? old?.syntax : old?.syntax;
      if (sop === undefined) throw new Error('No frozen syntax for ' + text);
      return { sop, ...(admission && { admission }), ...(old && !values.controlled && { status: old.nluStatus }) };
    },
  } } : {}),
});

try {
  const cases = [];
  for (const { id, draft, revisions } of rows) {
    const session = app.createSession();
    const turns = [];
    for (const text of [draft, ...revisions.map(spec => spec.text)]) {
      try {
        const { reply, syntax, meta, stages } = await session.turn(text, { captureStages: true });
        turns.push({ text, reply, syntax, admission: replay ? frozen.get(text)?.admission : sourceEnvelope(text),
          status: meta.status, nluStatus: meta.nluStatus,
          stages: stages.map(({ name, input, output }, i) => ({ name, ...(i === 0 && { input }), output })) });
      } catch (error) {
        turns.push({ text, error: error.message });
      }
    }
    cases.push({ id, turns });
  }
  console.log(JSON.stringify({ reader: app.nluEngine, digest, cases }));
} finally {
  await app.close();
}
