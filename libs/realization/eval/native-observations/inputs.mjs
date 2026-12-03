import { readFileSync } from 'node:fs';
import { readVal, writeVal } from '../../../kernel/src/sop.mjs';

export const labelCapture = readFileSync(new URL('labels.json', import.meta.url), 'utf8');
export const names = new Map(Object.entries(JSON.parse(labelCapture)));

export function renamed(wires) {
  const aliases = new Map(wires.map((wire, n) => [wire.id, 'variant.' + (n + 1)]));
  return wires.map(({ id, type, attrs }) => ({ id: aliases.get(id), type,
    attrs: Object.fromEntries(Object.entries(attrs).reverse().map(([key, terms]) => [key, terms.toReversed().map(token => {
      const term = readVal(token);
      return term.kind === 'ref' && aliases.has(term.v) ? writeVal(aliases.get(term.v), 'ref') : token;
    })])) })).reverse();
}
