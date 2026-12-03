import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { rows as holdout } from './panel.mjs';
import { rows as effectTarget } from '../effect-target-transfer/panel.mjs';
import { rows as effectScope } from '../effect-scope-transfer/panel.mjs';
import { rows as localAuthority } from '../local-authority-transfer/panel.mjs';
import { rows as outputRole } from '../output-role-transfer/panel.mjs';
import { rows as quantity } from '../quantity-request-transfer/panel.mjs';
import { rows as nominal } from '../nominal-request-transfer/panel.mjs';
import { rows as relative } from '../relative-source-transfer/panel.mjs';
import { rows as selector } from '../source-selector-transfer/panel.mjs';
import { rows as reshape } from '../reshape-transfer/panel.mjs';

const [baseline, candidate] = process.argv.slice(2);
const load = runtime => import(pathToFileURL(resolve(runtime, 'src/nlu/source-envelope.mjs')).href);
const { sourceEnvelopeProjection: before } = await load(baseline);
const { sourceEnvelopeProjection: after } = await load(candidate);
const signature = value => JSON.stringify(Object.entries(value ?? {}).sort());
const panels = { holdout, effectTarget, effectScope, localAuthority, outputRole, quantity, nominal, relative, selector, reshape };
const counts = Object.fromEntries(Object.entries(panels).map(([name, rows]) => {
  const changed = rows.filter(({ turns: [text] }) => {
    const left = before(text);
    const right = after(text);
    return left.status !== right.status || signature(left.admission) !== signature(right.admission);
  }).map(row => row.id);
  return [name, { turns: rows.length, changed }];
}));
console.log(JSON.stringify(counts, null, 2));
if (Object.values(counts).some(panel => panel.changed.length)) process.exitCode = 1;
