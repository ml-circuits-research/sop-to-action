import { readFileSync } from 'node:fs';
import { loadLegacyStageCase } from '../../libs/evaluation/legacy-fixture.mjs';

// The index preserves the original case sequence and the legacy result order of
// the few cases whose Markdown equivalents list the same wires in another order.
const index = JSON.parse(readFileSync(new URL('./legacy-case-order.json', import.meta.url), 'utf8'));
export const cases = index.map(entry => loadLegacyStageCase(...(Array.isArray(entry) ? entry : [entry])));
