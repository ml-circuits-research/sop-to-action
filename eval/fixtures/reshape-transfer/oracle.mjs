import { attrFirst, attrValues, readVal } from '../../../src/core/sop.mjs';

const reshape = /^(?:plan\.reshape_(?:goal|step)|tool\.reshape(?:_apply|_result)?)$/u;
const rejected = /(?:absent|ambiguous|invalid|limit|missing|no.?op|unchanged|unsupported|error)/u;

export function wordingMatches(row, text) {
  if (typeof text !== 'string' || !row.units) return false;
  if (row.mode === 'paragraph') return text === row.units.join(' ');
  const bullets = text.split(/\r?\n/u);
  return bullets.length === row.count && bullets.every((line, index) =>
    /^[-*•] /u.test(line) && line.slice(2) === row.units[index]);
}

export function dependsOn(circuit, activation, wanted) {
  const stack = [activation];
  const visited = new Set();
  while (stack.length) {
    const wire = stack.pop();
    if (!wire || visited.has(wire.id)) continue;
    if (wire.id === wanted) return true;
    visited.add(wire.id);
    for (const field of Object.values(wire.attrs)) {
      for (const token of field) {
        const { kind, v } = readVal(token);
        if (kind === 'ref') stack.push(circuit.get(v));
      }
    }
  }
  return false;
}

export function sourceMatches(row, circuit, passage) {
  if (passage?.type !== 'turn.passage' || !row.source) return false;
  const start = Number(attrFirst(passage, 'start'));
  const end = Number(attrFirst(passage, 'end'));
  const [prompt] = row.turns;
  const input = circuit.get(attrFirst(passage, 'turn'));
  return input?.type === 'turn.input' && attrFirst(input, 'text') === prompt
    && Number.isSafeInteger(start) && Number.isSafeInteger(end)
    && start === prompt.length - row.source.length && end === prompt.length
    && prompt.slice(start, end) === row.source && attrFirst(passage, 'text') === row.source;
}

export function unitsMatch(row, circuit, outcome, passage, reply, writes) {
  const units = attrValues(outcome, 'unit').map(id => circuit.get(id));
  if (!passage || typeof reply !== 'string' || units.length !== row.units?.length) return false;
  const passageStart = Number(attrFirst(passage, 'start'));
  let sourceCursor = 0;
  let outputCursor = 0;
  return units.every((wire, index) => {
    const text = row.units[index];
    const sourceStart = row.source.indexOf(text, sourceCursor);
    const outputStart = reply.indexOf(text, outputCursor);
    if (sourceStart < 0 || outputStart < 0) return false;
    sourceCursor = sourceStart + text.length;
    outputCursor = outputStart + text.length;
    return wire?.type === 'tool.reshape_unit' && attrFirst(wire, 'source') === passage.id
      && attrFirst(wire, 'text') === text && writes.includes(wire.id)
      && Number(attrFirst(wire, 'source_start')) === passageStart + sourceStart
      && Number(attrFirst(wire, 'source_end')) === passageStart + sourceCursor
      && Number(attrFirst(wire, 'output_start')) === outputStart
      && Number(attrFirst(wire, 'output_end')) === outputCursor;
  });
}

function receipt(circuit, activation, output, scope) {
  const witness = activation && circuit.get('receipt.' + activation.id);
  return witness?.type === 'exec.receipt' && attrFirst(witness, 'scope') === scope
    && attrFirst(witness, 'activation') === activation.id && attrFirst(witness, 'operation') === activation.type
    && attrValues(witness, 'writes').includes(output?.id);
}

export function inspect(row, turn) {
  const { circuit, meta, reply } = turn;
  const result = { id: row.id, reader: meta.nluStatus, status: meta.status };
  if (result.reader !== 'ok') return { ...result, complete: null };
  const passages = circuit.byType('turn.passage');
  const activations = circuit.wires.filter(wire => reshape.test(wire.type));
  const planned = activations.some(wire => wire.type.startsWith('plan.'));
  const source = passages.find(passage => sourceMatches(row, circuit, passage));
  const chat = circuit.byType('chat.reply').find(wire => attrFirst(wire, 'text') === reply);
  const effect = circuit.get(attrFirst(chat, 'source'));
  const executed = activations.find(wire => wire.type.startsWith('tool.') && receipt(circuit, wire, effect, 'tool_execution'));
  const render = circuit.byType('cnl.render').find(wire => attrValues(wire, 'input').includes(effect?.id)
    && attrValues(wire, 'input').includes(attrFirst(chat, 'template')));
  const backed = Boolean(executed && chat && receipt(circuit, render, chat, 'realization')
    && attrFirst(chat, 'result') === meta.status
    && [attrFirst(effect, 'text'), attrFirst(effect, 'value')].includes(reply));
  if (row.reason) {
    const consumesPassage = circuit.byType('exec.receipt').some(witness => {
      const wire = circuit.get(attrFirst(witness, 'activation'));
      return wire?.type.startsWith('tool.') && passages.some(passage => dependsOn(circuit, wire, passage.id));
    });
    const transformed = circuit.byType('tool.reshape_result').some(wire => attrFirst(wire, 'status') === 'reshape_found');
    const complete = row.mode ? !transformed : !activations.length && !consumesPassage;
    return { ...result, source: Boolean(source), planned, backed, control: row.reason, complete };
  }
  const exactSource = Boolean(source && dependsOn(circuit, executed, source.id) && dependsOn(circuit, effect, source.id));
  const wording = wordingMatches(row, reply);
  const units = Boolean(executed && unitsMatch(row, circuit, effect, source, reply,
    attrValues(circuit.get('receipt.' + executed.id), 'writes')));
  return { ...result, source: Boolean(source), planned, backed, exactSource, wording, units,
    complete: Boolean(backed && exactSource && wording && units && !rejected.test(meta.status)) };
}
