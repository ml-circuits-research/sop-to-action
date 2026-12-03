import { wordsOf } from '../../../../soplang-nlu/lib/syntax.mjs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { readVal } from '../../kernel/src/sop.mjs';
import { sliceRequestRegion } from '../../kernel/src/request-region.mjs';

const maxText = 16000;
const maxInputs = 256;
const maxParts = 64;
const ownerTypes = new Set(['syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination']);
const fieldName = /^[a-z][a-z0-9_]{0,63}$/u;
const punctuation = /^\p{P}$/u;

function slots(wire, key, kind) {
  const attrs = wire?.attrs;
  const raw = attrs && Object.hasOwn(attrs, key) ? attrs[key] : [];
  if (!Array.isArray(raw) || raw.some(value => typeof value !== 'string' || !value)) return null;
  try {
    const values = raw.map(readVal);
    return values.every(value => value.kind === kind) ? values.map(value => value.v) : null;
  } catch {
    return null;
  }
}

function one(wire, key, kind) {
  const values = slots(wire, key, kind);
  return values?.length === 1 ? values[0] : undefined;
}

function integer(wire, key) {
  const raw = one(wire, key, 'atom');
  const value = /^\d+$/u.test(raw ?? '') ? Number(raw) : NaN;
  return Number.isSafeInteger(value) ? value : NaN;
}

function unique(values) {
  return new Set(values).size === values.length;
}

function layoutPolicy(wire) {
  if (wire?.type !== 'tool.action_layout_policy') return null;
  const opens = slots(wire, 'open', 'string');
  const closes = slots(wire, 'close', 'string');
  const gaps = slots(wire, 'gap', 'string');
  const terminals = slots(wire, 'terminal', 'string');
  if (!opens || !closes || !gaps || !terminals || opens.length !== closes.length
      || !unique(opens) || !unique(closes) || !unique(gaps) || !unique(terminals)
      || [...opens, ...closes, ...gaps, ...terminals].some(char => !punctuation.test(char))) return null;
  const pairs = new Map(opens.map((open, index) => [open, closes[index]]));
  if (closes.some((close, index) => pairs.has(close) && close !== opens[index])
      || [...gaps, ...terminals].some(mark => pairs.has(mark) || closes.includes(mark))) return null;
  return { pairs, closes: new Set(closes), gaps: new Set(gaps), terminals: new Set(terminals) };
}

function collectQuotes(text, policy) {
  const stack = [];
  const quotes = [];
  let start = 0;
  for (const char of text) {
    const end = start + char.length;
    const active = stack.at(-1);
    if (active?.expected === char) {
      stack.pop();
      quotes.push({ start: active.start, innerStart: active.innerStart, innerEnd: start, end });
    } else if (policy.pairs.has(char) && !stack.some(quote => quote.expected === char)) {
      if (stack.length === maxParts || quotes.length === maxParts) return { status: 'limit' };
      stack.push({ start, innerStart: end, expected: policy.pairs.get(char) });
    } else if (policy.closes.has(char)) return { status: 'invalid' };
    start = end;
  }
  return stack.length ? { status: 'invalid' } : { status: 'verified', quotes };
}

function intersects(left, right) {
  return left.start < right.end && right.start < left.end;
}

function lexicalAnchor(span, turn, text, tokens, byId) {
  if (span?.type !== 'turn.lexical_span' || one(span, 'turn', 'ref') !== turn.id) return null;
  const owner = byId.get(one(span, 'source', 'ref'));
  const field = one(span, 'field', 'atom');
  const occurrence = integer(span, 'occurrence');
  const start = integer(span, 'start');
  const end = integer(span, 'end');
  const first = integer(span, 'first');
  const last = integer(span, 'last');
  if (!ownerTypes.has(owner?.type) || !fieldName.test(field ?? '') || !occurrence
      || end > text.length || !tokens[first] || !tokens[last] || last < first || tokens[first].start !== start || tokens[last].end !== end
      || text.slice(start, end) !== one(span, 'text', 'string')) return null;
  if ((span.attrs.last_start?.length && integer(span, 'last_start') !== tokens[last].start)
      || (span.attrs.penultimate_end?.length
        && (first === last || integer(span, 'penultimate_end') !== tokens[last - 1].end))) return null;
  const value = slots(owner, field, 'string')?.[occurrence - 1];
  if (value === undefined) return null;
  const words = wordsOf(value);
  if (words.length !== last - first + 1 || words.some((word, index) => word.text !== tokens[first + index].text)) return null;
  const fieldStart = start - words[0].start;
  const fieldEnd = end + value.length - words.at(-1).end;
  const exact = fieldStart >= 0 && fieldEnd <= text.length && text.slice(fieldStart, fieldEnd) === value;
  return { id: span.id, owner: owner.id, field, occurrence, start, end, fieldStart, fieldEnd, exact };
}

function order(parts) {
  return [...parts].sort((left, right) => left.start - right.start || left.end - right.end);
}

function fieldBounds(anchors, quotes, text) {
  if (anchors.some(anchor => !anchor.exact)) return null;
  const parts = order(anchors.map(anchor => ({ start: anchor.fieldStart, end: anchor.fieldEnd })));
  const { start } = parts[0];
  let end = start;
  for (const part of parts) {
    if (part.start < end || text.slice(end, part.start).trim()) return null;
    end = part.end;
  }
  const bounds = { start, end };
  return quotes.some(quote => intersects(quote, bounds)) ? null : bounds;
}

function valueBounds(anchors, quotes, text, codec) {
  if (codec === 'field') {
    const inner = fieldBounds(anchors, quotes, text);
    return inner && { ...inner, container_start: inner.start, container_end: inner.end };
  }
  if (codec !== 'quoted') return null;
  const encompassing = quotes.filter(quote =>
    anchors.every(anchor => quote.innerStart <= anchor.start && anchor.end <= quote.innerEnd));
  if (encompassing.length !== 1) return null;
  const { start, end, innerStart, innerEnd } = encompassing[0];
  return { start: innerStart, end: innerEnd, container_start: start, container_end: end };
}

function closedSurface(parts, text, policy) {
  const ordered = order(parts);
  if (text.slice(0, ordered[0].start).trim()) return false;
  let end = ordered[0].start;
  for (const part of ordered) {
    const gap = text.slice(end, part.start).trim();
    if (part.start < end || (gap && !policy.gaps.has(gap))) return false;
    end = part.end;
  }
  const tail = text.slice(end).trim();
  return !tail || policy.terminals.has(tail);
}

function profile(inputs, query) {
  const invalid = { status: 'invalid' };
  if (inputs.length > maxInputs) return { status: 'limit' };
  const byId = new Map(inputs.map(wire => [wire.id, wire]));
  const get = key => byId.get(one(query, key, 'ref'));
  const turn = get('turn');
  const action = get('action');
  const policyWire = get('policy');
  const policy = layoutPolicy(policyWire);
  const region = get('region_query');
  const original = one(turn, 'text', 'string');
  const header = slots(query, 'header', 'ref');
  const arguments_ = slots(query, 'argument', 'ref');
  const inspect = slots(query, 'inspect', 'ref');
  const inventory = slots(query, 'input', 'ref');
  if (turn?.type !== 'turn.input' || original === undefined || action?.type !== 'syntax.clause' || !policy
      || !header?.length || !arguments_?.length || !unique(header) || !unique(arguments_)
      || !inspect || !unique(inspect) || !inventory || !unique(inventory) || byId.size !== inputs.length) return invalid;
  if (original.length > maxText || header.length + arguments_.length + inspect.length > maxParts) return { status: 'limit' };

  const required = new Set([turn.id, action.id, policyWire.id, ...header, ...arguments_]);
  let text = original;
  // Every content offset is absolute in the original turn. A region query
  // can narrow its end only, so canonical token indexes never need rebasing.
  if (query.attrs.region_query?.length) {
    if (region?.type !== 'tool.request_region' || one(region, 'turn', 'ref') !== turn.id
        || one(region, 'side', 'atom') !== 'before') return invalid;
    const operands = slots(region, 'input', 'ref');
    if (!operands || operands.some(id => !byId.has(id))) return invalid;
    required.add(region.id);
    for (const id of operands) required.add(id);
    let verified;
    try {
      [verified] = sliceRequestRegion(operands.map(id => byId.get(id)), region).add;
    } catch (error) {
      if (error instanceof TypeError || error instanceof SyntaxError) return invalid;
      throw error;
    }
    const status = one(verified, 'status', 'atom');
    if (status !== 'verified') return status === 'limit' ? { status } : invalid;
    text = one(verified, 'text', 'string');
  }

  const { status, quotes } = collectQuotes(text, policy);
  if (status !== 'verified') return { status };
  const tokens = wordsOf(original);
  const allAnchorIds = new Set();
  const ownedFields = new Set();
  function anchorsFor(ids) {
    const anchors = [];
    for (const id of ids) {
      if (allAnchorIds.has(id)) return null;
      const anchor = lexicalAnchor(byId.get(id), turn, text, tokens, byId);
      if (!anchor) return null;
      const field = JSON.stringify([anchor.owner, anchor.field, anchor.occurrence]);
      if (ownedFields.has(field)) return null;
      ownedFields.add(field);
      allAnchorIds.add(id);
      required.add(id);
      required.add(anchor.owner);
      anchors.push(anchor);
    }
    return anchors;
  }

  const links = anchorsFor(header);
  if (!links || links.filter(anchor => anchor.owner === action.id && anchor.field === 'verb' && anchor.occurrence === 1).length !== 1) {
    return invalid;
  }
  const headerParts = links.map(anchor => fieldBounds([anchor], quotes, text));
  if (headerParts.includes(null)) return invalid;

  const values = [];
  const roles = new Set();
  for (const id of arguments_) {
    const argument = byId.get(id);
    const role = one(argument, 'role', 'ref');
    const owner = one(argument, 'owner', 'ref');
    const codec = one(argument, 'codec', 'atom');
    const ids = slots(argument, 'anchor', 'ref');
    if (argument?.type !== 'tool.action_argument_source' || !role || roles.has(role) || byId.get(role)?.type !== 'sem.action_role_spec'
        || !['syntax.nominal', 'syntax.coordination'].includes(byId.get(owner)?.type) || !ids?.length || !unique(ids)) return invalid;
    if (ids.length + allAnchorIds.size + inspect.length > maxParts) return { status: 'limit' };
    const anchors = anchorsFor(ids);
    if (!anchors?.some(anchor => anchor.owner === owner)) return invalid;
    const ordered = order(anchors);
    if (ordered.some((anchor, index) => index > 0 && intersects(ordered[index - 1], anchor))) return invalid;
    const bounds = valueBounds(anchors, quotes, text, codec);
    if (!bounds || bounds.start >= bounds.end) return invalid;
    roles.add(role);
    required.add(role);
    required.add(owner);
    values.push({ argument: id, role, owner, anchor: ids, codec, ...bounds, text: text.slice(bounds.start, bounds.end) });
  }

  const observed = [];
  for (const id of inspect) {
    if (allAnchorIds.has(id)) return invalid;
    // Inspection checks the whole original turn, so an exact witness in a
    // verified formatting suffix stays observable without becoming payload.
    const span = lexicalAnchor(byId.get(id), turn, original, tokens, byId);
    if (!span) return invalid;
    allAnchorIds.add(id);
    required.add(id);
    required.add(span.owner);
    observed.push(span);
  }
  for (const span of order(observed)) {
    const start = span.exact ? span.fieldStart : span.start;
    const end = span.exact ? span.fieldEnd : span.end;
    const containing = values.filter(value => value.codec === 'quoted' && value.start <= start && end <= value.end);
    if (containing.length === 1) (containing[0].support ??= []).push(span.id);
  }

  if (required.size !== inventory.length || required.size !== inputs.length
      || inventory.some(id => !required.has(id) || !byId.has(id))) return invalid;
  const sourceParts = values.map(value => ({ start: value.container_start, end: value.container_end }));
  return closedSurface([...headerParts, ...sourceParts], text, policy)
    ? { status: 'verified', values, anchors: [...allAnchorIds].map(id => byId.get(id)) } : invalid;
}

export function verifyActionLayout(inputs, query) {
  const circuit = new Circuit();
  const refs = ['turn', 'policy', 'action', 'region_query'];
  const context = { query: query.id, ...Object.fromEntries(refs.map(key => [key, one(query, key, 'ref')])) };
  const kinds = Object.fromEntries(['query', ...refs].map(key => [key, 'ref']));
  const { status, values = [], anchors = [] } = profile(inputs, query);
  const layout = query.id + '.result';
  const results = values.map((value, index) => circuit.makeWire(query.id + '.value.' + index, 'tool.action_source_value', {
    ...context, layout, ...value,
  }, { ...kinds, layout: 'ref', argument: 'ref', role: 'ref', owner: 'ref', anchor: 'ref', support: 'ref', text: 'string' }));
  const byId = new Map(inputs.map(wire => [wire.id, wire]));
  const snapshots = anchors.map((span, index) => {
    const owner = byId.get(one(span, 'source', 'ref'));
    const field = one(span, 'field', 'atom');
    const proof = circuit.makeWire(query.id + '.anchor.' + index, 'tool.action_source_anchor', {
      query: query.id, layout, origin: span.id, owner_value: slots(owner, field, 'string'),
    }, { query: 'ref', layout: 'ref', origin: 'ref', owner_value: 'string' });
    proof.attrs = { ...Object.fromEntries(Object.entries(span.attrs).map(([key, entries]) => [key, [...entries]])), ...proof.attrs };
    return proof;
  });
  return { add: [circuit.makeWire(layout, 'tool.action_layout_result', {
    ...context, status, input_text: one(byId.get(context.turn), 'text', 'string') ?? '',
    value: results.map(result => result.id), anchor: snapshots.map(proof => proof.id),
  }, { ...kinds, input_text: 'string', value: 'ref', anchor: 'ref' }), ...results, ...snapshots] };
}
