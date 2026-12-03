import { Circuit } from '../../kernel/src/circuit.mjs';
import { readVal } from '../../kernel/src/sop.mjs';

const maxText = 32768;
const maxUnits = 128;
const maxAffix = 64;
const fieldName = /^[a-z][a-z0-9_]{0,63}$/u;
const whitespace = /^\s*$/u;
const lineEnd = /^[^\S\r\n]*(?:\r?\n)?$/u;
const lineBreak = /^[^\S\r\n]*\r?\n/u;
const ordinal = /^([1-9][0-9]{0,2})([^\p{L}\p{N}\s])([ \t]+)$/u;
const numberMark = /^[^\p{L}\p{N}\s]$/u;

function slots(wire, field, kind) {
  if (!wire || !field || !Object.hasOwn(wire.attrs, field)) return [];
  const decoded = wire.attrs[field].map(readVal);
  return decoded.every(value => value.kind === kind) ? decoded.map(value => value.v) : null;
}

function one(wire, field, kind) {
  const values = slots(wire, field, kind);
  return values?.length === 1 ? values[0] : undefined;
}

function offset(wire, field) {
  const value = one(wire, field, 'atom');
  if (value === undefined || !/^\d+$/u.test(value)) return NaN;
  return Number(value);
}

const sourceFields = ['source_turn', 'source_text', 'source_start', 'source_end'];
const resultFields = ['result_source', 'result_invocation', 'result_status', 'result_value', 'result_unit'];
const unitFields = ['unit_source', 'unit_text', 'unit_source_start', 'unit_source_end', 'unit_output_start', 'unit_output_end'];
const affixFields = ['output_prefix', 'unit_prefix', 'output_separator', 'output_suffix'];

function settings(policy) {
  const config = {};
  for (const keys of [['turn_text'], sourceFields, resultFields, unitFields, ['producer_input']]) {
    const values = keys.map(key => one(policy, key, 'string'));
    if (values.some(value => !fieldName.test(value ?? '')) || new Set(values).size !== values.length) return null;
    keys.forEach((key, index) => { config[key] = values[index]; });
  }
  for (const key of ['found_status', 'producer_stage', 'source_gap']) {
    config[key] = one(policy, key, 'atom');
    if (!config[key]) return null;
  }
  for (const key of affixFields) {
    const value = one(policy, key, 'string');
    if (value === undefined || value.length > maxAffix) return null;
    config[key] = value;
  }
  const marks = slots(policy, 'number_mark', 'string');
  if (!marks || !marks.every(mark => numberMark.test(mark))) return null;
  if (config.source_gap === 'numbered_lines' && !marks.length) return null;
  if (config.source_gap === 'whitespace' && marks.length) return null;
  if (!['numbered_lines', 'whitespace'].includes(config.source_gap)) return null;
  return { ...config, marks };
}

function sameList(actual, expected) {
  return actual?.length === expected.length && actual.every((value, index) => value === expected[index]);
}

function sameInventory(actual, expected) {
  if (actual?.length !== expected.length) return false;
  const unique = new Set(actual);
  return unique.size === expected.length && expected.every(id => unique.has(id));
}

function inRange(text, start, end) {
  const safeBoundary = index => !(text.charCodeAt(index - 1) >= 0xd800 && text.charCodeAt(index - 1) <= 0xdbff
    && text.charCodeAt(index) >= 0xdc00 && text.charCodeAt(index) <= 0xdfff);
  return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start
    && end <= text.length && safeBoundary(start) && safeBoundary(end);
}

function delimiter(gap, index, mark, config) {
  if (config.source_gap === 'whitespace') return whitespace.test(gap) ? '' : null;
  const afterBreak = index ? lineBreak.exec(gap)?.[0] : '';
  if (afterBreak === undefined) return null;
  const match = ordinal.exec(gap.slice(afterBreak.length));
  const current = match?.[2];
  return Number(match?.[1]) === index + 1 && config.marks.includes(current) && (!mark || mark === current)
    ? current : null;
}

function checkCopies({ source, turn, result, units }, config) {
  const original = one(turn, config.turn_text, 'string');
  const sourceText = one(source, config.source_text, 'string');
  const value = one(result, config.result_value, 'string');
  if (original === undefined || sourceText === undefined || value === undefined || !sourceText.trim()) return 'invalid';
  if (original.length > maxText || sourceText.length > maxText || value.length > maxText) return 'limit';
  const start = offset(source, config.source_start);
  const end = offset(source, config.source_end);
  if (!inRange(original, start, end) || original.slice(start, end) !== sourceText) return 'invalid';

  let sourceCursor = start;
  let output = config.output_prefix;
  let mark = '';
  for (const [index, unit] of units.entries()) {
    const payload = one(unit, config.unit_text, 'string');
    const sourceStart = offset(unit, config.unit_source_start);
    const sourceEnd = offset(unit, config.unit_source_end);
    const outputStart = offset(unit, config.unit_output_start);
    const outputEnd = offset(unit, config.unit_output_end);
    if (one(unit, config.unit_source, 'ref') !== source.id || !payload?.trim()
        || sourceStart < sourceCursor || sourceEnd > end || !inRange(original, sourceStart, sourceEnd)
        || !inRange(value, outputStart, outputEnd)) return 'invalid';
    mark = delimiter(original.slice(sourceCursor, sourceStart), index, mark, config);
    if (mark === null || original.slice(sourceStart, sourceEnd) !== payload) return 'invalid';
    if (index) output += config.output_separator;
    output += config.unit_prefix;
    if (outputStart !== output.length || value.slice(outputStart, outputEnd) !== payload) return 'invalid';
    output += payload;
    if (outputEnd !== output.length) return 'invalid';
    sourceCursor = sourceEnd;
  }

  const tail = original.slice(sourceCursor, end);
  const tailPolicy = config.source_gap === 'whitespace' ? whitespace : lineEnd;
  return tailPolicy.test(tail) && output + config.output_suffix === value ? 'verified' : 'invalid';
}

function checkMap(inputs, node) {
  const byId = new Map(inputs.map(wire => [wire.id, wire]));
  const get = key => byId.get(one(node, key, 'ref'));
  const context = get('context');
  const source = get('source');
  const turn = get('turn');
  const result = get('result');
  const producer = get('invocation');
  const receipt = get('receipt');
  const unitIds = slots(node, 'unit', 'ref');
  if (!unitIds?.length || ![context, source, turn, result, producer, receipt].every(Boolean)) return 'invalid';
  if (unitIds.length > maxUnits) return 'limit';
  const expected = [context.id, source.id, turn.id, result.id, producer.id, receipt.id, ...unitIds];
  if (!sameInventory(inputs.map(wire => wire.id), expected) || !sameInventory(slots(node, 'input', 'ref'), expected)) return 'invalid';
  if (context.type !== 'tool.span_map_policy' || receipt.type !== 'exec.receipt') return 'invalid';
  const config = settings(context);
  if (!config) return 'invalid';

  const producerInputs = slots(producer, config.producer_input, 'ref');
  if (one(source, config.source_turn, 'ref') !== turn.id || one(result, config.result_source, 'ref') !== source.id
      || one(result, config.result_invocation, 'ref') !== producer.id
      || one(result, config.result_status, 'atom') !== config.found_status
      || !producerInputs?.includes(source.id) || !producerInputs.includes(turn.id)
      || receipt.id !== 'receipt.' + producer.id || one(receipt, 'activation', 'atom') !== producer.id
      || one(receipt, 'operation', 'atom') !== producer.type || one(receipt, 'scope', 'atom') !== config.producer_stage
      || !sameList(slots(result, config.result_unit, 'ref'), unitIds)
      || !sameInventory(slots(receipt, 'writes', 'atom'), [result.id, ...unitIds])) return 'invalid';
  return checkCopies({ source, turn, result, units: unitIds.map(id => byId.get(id)) }, config);
}

export function verifySpanMap(inputs, node) {
  const status = checkMap(inputs, node);
  const proof = new Circuit().makeWire(node.id + '.result', 'tool.span_map_result', {
    invocation: node.id,
    source: one(node, 'source', 'ref'),
    result: one(node, 'result', 'ref'),
    status,
    unit: status === 'verified' ? slots(node, 'unit', 'ref') : [],
  }, { invocation: 'ref', source: 'ref', result: 'ref', unit: 'ref' });
  return { add: [proof] };
}
