import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { rows as holdout } from './panel.mjs';
import { rows as previousAnswer } from '../answer-obligation-transfer/panel.mjs';
import { rows as previousSurface } from '../surface-role-transfer/panel.mjs';

import { rows as previousOperator } from '../operator-ownership-transfer/panel.mjs';

import { rows as previousAction } from '../action-role-transfer/panel.mjs';

import { rows as previousLiteral } from '../literal-owner-transfer/panel.mjs';

import { rows as previousSource } from '../source-region-transfer/panel.mjs';

const [baseline, candidate] = process.argv.slice(2);
const load = runtime => import(pathToFileURL(resolve(runtime, 'src/nlu/source-envelope.mjs')).href);
const { sourceEnvelopeProjection: before } = await load(baseline);
const { sourceEnvelopeProjection: after } = await load(candidate);
const signature = value => JSON.stringify(Object.entries(value ?? {}).sort());
const counts = Object.fromEntries(Object.entries({ holdout, previousAnswer, previousSurface, previousOperator, previousAction, previousLiteral, previousSource }).map(([panel, rows]) => {
  const changed = rows.filter(({ turns: [text] }) => {
    const left = before(text);
    const right = after(text);
    return left.status !== right.status || signature(left.admission) !== signature(right.admission);
  }).map(row => row.id);
  return [panel, { turns: rows.length, changed }];
}));
console.log(JSON.stringify(counts, null, 2));
if (Object.values(counts).some(panel => panel.changed.length)) process.exitCode = 1;
