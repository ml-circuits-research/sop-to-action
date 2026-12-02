import { attrFirst } from '../../../src/core/sop.mjs';
import { verify } from '../supplied-text-transfer/oracle.mjs';

const segments = new Intl.Segmenter('en', { granularity: 'sentence' });

export function inspect(row, turn) {
  const result = verify(row, turn);
  if (!row.budget || result.complete === null) return result;
  const { circuit, reply } = turn;
  const chat = circuit.byType('chat.reply').find(wire => attrFirst(wire, 'text') === reply);
  const outcome = circuit.get(attrFirst(chat, 'source'));
  const selection = circuit.get(attrFirst(outcome, 'selection'));
  const traced = selection?.type === 'tool.extract_selection'
    && attrFirst(selection, 'mode') === 'exact' && Number(attrFirst(selection, 'limit')) === row.budget;
  const delivered = [...segments.segment(reply)].filter(({ segment }) => segment.trim()).length === row.budget;
  return { ...result, budget: { expected: row.budget, traced, delivered },
    complete: result.complete && traced && delivered };
}
