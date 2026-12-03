import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { ExecutionLimit } from './wave-executor.mjs';
import { parseSop, tokenizeSop, readVal, writeVal, attrFirst, attrValues } from './sop.mjs';

const inputOperators = new Set(['matches', 'capture', 'capture_span', 'different', 'adjacent', 'outside', 'inside', 'before', 'range', 'less', 'starts_with', 'matches_slice', 'matches_slice_regex']);

function integer(value) {
  return typeof value === 'string' && /^-?\d+$/u.test(value) ? BigInt(value) : null;
}

function orderedInteger(value) {
  return typeof value === 'string' && value.length <= 128 + Number(value.startsWith('-')) ? integer(value) : null;
}

// Store projection cardinality without changing the values used by other selectors.
const nonscalarBindings = new WeakMap();

// Each selector is one SOP node declaration without its id. Variables join
// decoded atom/string/ref values. The selector's id slot addresses the node id.
// all.slot and rest.slot bind ordered values, adjacent.slot joins neighboring values,
// before.slot compares lexically. less.slot compares exact integer scalars,
// inside.slot matches a member of a bound list or literal set, outside.slot excludes
// members of a bound list, and range.slot checks inclusive integer bounds.
// next.slot reads an integer successor; length.slot reads a single decoded
// value's UTF-16 length. starts_with.slot checks an exact literal prefix.
// matches_slice.slot="?start ?end ?text" checks an exact scalar source interval.
// matches_slice_regex.slot checks the complete interval against a constant pattern.
// field.var.slot reads the exact attribute named by an already bound slot variable;
// all.field.var.slot retains its complete ordered value inventory.
// capture.slot binds the named groups of a regular expression.
// capture_span.slot also binds group.start/group.end relative to one raw scalar.
// In outputs, refs/strings/atoms.slot copy typed lists; words.slot joins text parts.
function selector(text, output = false) {
  const [wire, ...extra] = parseSop(`@selector ${text}`);
  if (extra.length) throw new Error(`Expected one graph selector: ${text}`);
  const fields = Object.entries(wire.attrs).flatMap(([key, rawValues]) => rawValues.map((raw) => {
    const mode = key.split('.')[0];
    const operator = !output && inputOperators.has(mode) ? mode : 'equal';
    const slot = operator === 'equal' ? key : key.slice(mode.length + 1);
    const value = readVal(raw);
    let regex = ['matches', 'capture', 'capture_span'].includes(operator)
      ? new RegExp(value.v, operator === 'capture_span' ? 'diu' : 'iu') : null;
    if (regex && value.kind === 'var') throw new Error(`Regex is not constant: ${text}`);
    if (operator === 'capture_span' && /^(fold|length|count|next|all|rest)\./u.test(slot)) {
      throw new Error(`Span capture requires an untransformed scalar field: ${text}`);
    }
    if (output && slot === 'as' && value.kind !== 'var') throw new Error(`Output id must be a variable: ${text}`);
    const pair = operator === 'adjacent' ? value.v.trim().split(/\s+/u).filter(Boolean).map(readVal) : null;
    if (pair && (value.kind !== 'string' || pair.length !== 2 || pair.some(({ kind, v }) => kind !== 'var' || !v))) {
      throw new Error(`Adjacent selector requires two variables: ${text}`);
    }
    const sliceOperator = operator === 'matches_slice' || operator === 'matches_slice_regex';
    const slice = sliceOperator && value.kind === 'string' ? tokenizeSop(value.v).map(readVal) : null;
    if (operator === 'matches_slice' && (!slice || slice.length !== 3 || slice.some(({ kind, v }) => kind !== 'var' || !v))) {
      throw new Error(`Slice selector requires three bound variables: ${text}`);
    }
    if (operator === 'matches_slice_regex') {
      if (!slice || slice.length !== 3 || slice.slice(0, 2).some(({ kind, v }) => kind !== 'var' || !v)
          || slice[2].kind !== 'string' || /^(fold|length|count|next|all|rest)\./u.test(slot)) {
        throw new Error(`Slice regex requires two bound variables and a constant quoted pattern on a raw scalar field: ${text}`);
      }
      regex = new RegExp('^(?:' + slice.pop().v + ')(?![\\s\\S])', 'u');
    }
    if (operator === 'before' && value.kind !== 'var') throw new Error(`Before selector requires a bound variable: ${text}`);
    if (operator === 'less' && (value.kind !== 'var' || !value.v)) {
      throw new Error(`Less selector requires a bound variable: ${text}`);
    }
    if (operator === 'outside' && value.kind !== 'var') throw new Error(`Outside selector requires a list variable: ${text}`);
    let members;
    if (operator === 'inside' && value.kind !== 'var') {
      const entries = value.kind === 'string' ? tokenizeSop(value.v).map(readVal) : [];
      if (!entries.length || entries.some((entry) => entry.kind === 'var' || (entry.kind === 'ref' && !entry.v))) {
        throw new Error(`Inside selector requires a list variable or a nonempty literal set: ${text}`);
      }
      members = new Set(entries.map(({ v }) => v));
    }
    let bounds;
    if (operator === 'range') {
      bounds = value.kind === 'string' ? value.v.trim().split(/\s+/u).map(integer) : [];
      if (bounds.length !== 2 || bounds.some((bound) => bound === null) || bounds[0] > bounds[1]) {
        throw new Error(`Range selector requires two ordered integer bounds: ${text}`);
      }
    }
    return { slot, operator, value, pair, slice, regex, members, bounds };
  }));
  return { type: wire.type, fields, source: text };
}

function collection(text) {
  const { type, fields } = selector(text);
  const targets = fields.filter(({ slot }) => slot === 'as');
  if (targets.length !== 1 || targets[0].operator !== 'equal' || targets[0].value.kind !== 'var') {
    throw new Error(`A collection requires one as=?variable: ${text}`);
  }
  const projections = fields.filter(({ slot }) => slot === 'project');
  const [projection] = projections;
  if (projections.length > 1 || (projection && (projection.operator !== 'equal'
      || projection.value.kind !== 'atom' || !/^[A-Za-z_][\w-]*(?:\.[\w][\w-]*)*$/u.test(projection.value.v)))) {
    throw new Error(`A collection project must name one literal reference field: ${text}`);
  }
  const limits = new Map();
  for (const name of ['min_count', 'max_count']) {
    const selected = fields.filter(({ slot }) => slot === name);
    const [field] = selected;
    if (selected.length > 1 || (field && (field.operator !== 'equal'
      || field.value.kind !== 'atom' || !/^\d+$/u.test(field.value.v)
      || !Number.isSafeInteger(Number(field.value.v))))) {
      throw new Error(`Invalid collection ${name}: ${text}`);
    }
    if (field) limits.set(name, field);
  }
  const minimum = Number(limits.get('min_count')?.value.v ?? 0);
  const maximum = Number(limits.get('max_count')?.value.v ?? Number.MAX_SAFE_INTEGER);
  if (maximum < minimum) throw new Error(`Invalid collection cardinality range: ${text}`);
  return {
    type, source: text, fields: fields.filter((field) => field !== targets[0] && field !== projection && ![...limits.values()].includes(field)),
    target: targets[0].value.v, project: projection?.value.v, minimum, maximum,
  };
}

export function loadGraphRules(file) {
  return parseGraphRules(readFileSync(file, 'utf8'));
}

export function parseGraphRules(text) {
  const rules = [];
  for (const wire of parseSop(text)) {
    if (wire.type !== 'graph.rule') throw new Error(`Unexpected graph rule type: ${wire.type}`);
    const stage = Number(attrFirst(wire, 'stage', 0));
    const when = attrValues(wire, 'when').map((value) => selector(value));
    const unless = attrValues(wire, 'unless').map((value) => selector(value));
    const collect = attrValues(wire, 'collect').map(collection);
    const emit = attrValues(wire, 'emit').map((value) => selector(value, true));
    const update = attrValues(wire, 'update').map((value) => selector(value, true));
    const consume = (wire.attrs.consume || []).map(readVal);
    const attrs = new Set(['stage', 'when', 'unless', 'collect', 'emit', 'update', 'consume']);
    if (Object.keys(wire.attrs).some((key) => !attrs.has(key))
      || !Number.isSafeInteger(stage) || stage < 0 || !when.length || (!emit.length && !update.length && !consume.length)
      || [...emit, ...update].some(({ fields }) => fields.filter(({ slot }) => slot === 'as' || slot === 'at').length > 1)
      || update.some(({ fields }) => !fields.some(({ slot }) => slot === 'at'))
      || consume.some(({ kind }) => kind !== 'var')) {
      throw new Error(`Invalid graph rule: ${wire.id}`);
    }
    rules.push({ id: wire.id, stage, when, unless, collect, emit, update, consume: consume.map(({ v }) => v) });
  }
  return rules.sort((a, b) => a.stage - b.stage);
}

function decodedValues(fact, key, cache) {
  if (!cache) return attrValues(fact, key);
  if (!cache.has(fact)) cache.set(fact, new Map());
  const fields = cache.get(fact);
  if (!fields.has(key)) fields.set(key, attrValues(fact, key));
  return fields.get(key);
}

function fieldValues(fact, key, cache) {
  if (key === 'id') return [fact.id];
  for (const prefix of ['first.', 'last.', 'count.', 'all.', 'rest.', 'next.', 'fold.', 'length.']) {
    if (!key.startsWith(prefix)) continue;
    const items = decodedValues(fact, key.slice(prefix.length), cache);
    if (prefix === 'fold.') return items.map((item) => String(item).toLowerCase());
    if (prefix === 'count.') return [String(items.length)];
    if (prefix === 'length.') return items.length === 1 ? [String(items[0].length)] : [];
    if (prefix === 'all.') return [items];
    if (prefix === 'rest.') return [items.slice(1)];
    if (prefix === 'next.') {
      const number = Number(items[0]);
      return items.length === 1 && /^-?\d+$/u.test(items[0]) && Number.isSafeInteger(number) && Number.isSafeInteger(number + 1)
        ? [String(number + 1)] : [];
    }
    return items.length ? [prefix === 'first.' ? items[0] : items.at(-1)] : [];
  }
  return decodedValues(fact, key, cache);
}

function sameValue(left, right) {
  return Array.isArray(left)
    ? Array.isArray(right) && left.length === right.length && left.every((value, index) => value === right[index])
    : left === right;
}

function bind(binding, variable, actual, scalar = true) {
  if (binding.has(variable)) return sameValue(binding.get(variable), actual) ? binding : null;
  const extended = new Map(binding).set(variable, actual);
  const nonscalar = nonscalarBindings.get(binding);
  if (!scalar) nonscalarBindings.set(extended, new Set(nonscalar).add(variable));
  else if (nonscalar) nonscalarBindings.set(extended, nonscalar);
  return extended;
}

function equal(text, literal) {
  if (Array.isArray(text)) return false;
  return String(text).toLowerCase() === String(literal).toLowerCase();
}

function* onFact(fact, fields, binding, index = 0, decoded, count) {
  count?.();
  const field = fields[index];
  if (!field) {
    yield binding;
    return;
  }
  const { slot, operator, value, pair, slice, regex, members, bounds } = field;
  const variable = value.kind === 'var';
  const dynamic = /^(count\.|all\.)?field\.var\.(.+)$/u.exec(slot);
  const attribute = dynamic && binding.get(dynamic[2]);
  const values = !dynamic ? fieldValues(fact, slot, decoded)
    : typeof attribute !== 'string' ? []
    : dynamic[1] === 'count.' ? [String(decodedValues(fact, attribute, decoded).length)]
    : dynamic[1] === 'all.' ? [decodedValues(fact, attribute, decoded)] : decodedValues(fact, attribute, decoded);
  if (operator === 'less') {
    const left = values.length === 1 ? orderedInteger(values[0]) : null;
    const right = nonscalarBindings.get(binding)?.has(value.v) ? null : orderedInteger(binding.get(value.v));
    if (left !== null && right !== null && left < right) yield* onFact(fact, fields, binding, index + 1, decoded, count);
    return;
  }
  if (operator === 'starts_with') {
    const prefix = variable ? binding.get(value.v) : value.v;
    if (values.length === 1 && typeof values[0] === 'string' && typeof prefix === 'string'
      && (!variable || !nonscalarBindings.get(binding)?.has(value.v)) && values[0].startsWith(prefix)) {
      yield* onFact(fact, fields, binding, index + 1, decoded, count);
    }
    return;
  }
  if (operator === 'matches_slice' || operator === 'matches_slice_regex') {
    const parameters = slice.map(({ v }) => binding.get(v));
    const start = orderedInteger(parameters[0]), end = orderedInteger(parameters[1]);
    if (values.length !== 1 || typeof values[0] !== 'string' || (!regex && typeof parameters[2] !== 'string')
      || slice.some(({ v }) => nonscalarBindings.get(binding)?.has(v))
      || start === null || end === null || start < 0n || end < start || end > BigInt(values[0].length)) return;
    const source = values[0], low = Number(start), high = Number(end);
    const safe = offset => !(source.charCodeAt(offset - 1) >= 0xd800 && source.charCodeAt(offset - 1) <= 0xdbff
      && source.charCodeAt(offset) >= 0xdc00 && source.charCodeAt(offset) <= 0xdfff);
    const interval = source.slice(low, high);
    if (safe(low) && safe(high) && (regex ? regex.test(interval) : interval === parameters[2])) {
      yield* onFact(fact, fields, binding, index + 1, decoded, count);
    }
    return;
  }
  if (operator === 'adjacent') {
    for (let position = 1; position < values.length; position++) {
      count?.();
      const first = bind(binding, pair[0].v, values[position - 1]);
      const second = first && bind(first, pair[1].v, values[position]);
      if (second) yield* onFact(fact, fields, second, index + 1, decoded, count);
    }
    return;
  }
  for (const actual of values) {
    count?.();
    if (operator === 'matches') {
      if (regex.test(actual)) yield* onFact(fact, fields, binding, index + 1, decoded, count);
    } else if (operator === 'capture' || operator === 'capture_span') {
      if (typeof actual !== 'string' || (operator === 'capture_span' && values.length !== 1)) continue;
      const match = regex.exec(actual);
      const groups = match?.groups;
      if (!groups) continue;
      let matched = binding;
      for (const [name, captured] of Object.entries(groups)) {
        if (captured === undefined) continue;
        matched = bind(matched, name, captured, values.length === 1);
        if (!matched) break;
        if (operator === 'capture_span') {
          const [start, end] = match.indices.groups[name];
          matched = bind(matched, name + '.start', String(start));
          if (matched) matched = bind(matched, name + '.end', String(end));
          if (!matched) break;
        }
      }
      if (matched) yield* onFact(fact, fields, matched, index + 1, decoded, count);
    } else if (operator === 'different') {
      if (variable ? binding.has(value.v) && !sameValue(binding.get(value.v), actual) : !equal(actual, value.v)) {
        yield* onFact(fact, fields, binding, index + 1, decoded, count);
      }
    } else if (operator === 'before') {
      const other = binding.get(value.v);
      if (typeof actual === 'string' && typeof other === 'string' && actual < other) {
        yield* onFact(fact, fields, binding, index + 1, decoded, count);
      }
    } else if (operator === 'inside' || operator === 'outside') {
      const list = binding.get(value.v);
      const matches = members ? members.has(actual) : Array.isArray(list) && list.includes(actual);
      if (operator === 'inside' ? matches : Array.isArray(list) && !matches) {
        yield* onFact(fact, fields, binding, index + 1, decoded, count);
      }
    } else if (operator === 'range') {
      const number = integer(actual);
      if (number !== null && number >= bounds[0] && number <= bounds[1]) {
        yield* onFact(fact, fields, binding, index + 1, decoded, count);
      }
    } else {
      const extended = variable ? bind(binding, value.v, actual, values.length === 1) : equal(actual, value.v) && binding;
      if (extended) yield* onFact(fact, fields, extended, index + 1, decoded, count);
    }
  }
}

function* join(index, selectors, binding, position = 0, witnesses = []) {
  const condition = selectors[position];
  if (!condition) {
    yield { binding, witnesses };
    return;
  }
  for (const node of candidates(index, condition, binding)) {
    for (const extended of onFact(node, condition.fields, binding, 0, index.decoded)) {
      yield* join(index, selectors, extended, position + 1, [...witnesses, node.id]);
    }
  }
}

function bound(binding, value, rule) {
  if (value.kind !== 'var') return value.v;
  if (!binding.has(value.v)) throw new Error(`Unbound graph output ?${value.v} in ${rule}`);
  return binding.get(value.v);
}

function stableId(rule, key, position, addressScope) {
  const address = addressScope === undefined ? [rule, key, position] : [addressScope, rule, key, position];
  const hash = createHash('sha256').update(JSON.stringify(address)).digest('hex');
  return `gr.${hash.slice(0, 24)}`;
}

function prepareOutputs(rule, binding, key, active, witnesses, addressScope) {
  const available = new Map(binding);
  const outputs = [...rule.emit, ...rule.update];
  const ids = outputs.map((output, position) => {
    const target = output.fields.find(({ slot }) => slot === 'at');
    if (target) {
      const id = bound(binding, target.value, rule.id);
      if (!witnesses.includes(id)) throw new Error(`Graph rule ${rule.id} can only replace matched facts`);
      return id;
    }
    const id = stableId(rule.id, key, position, addressScope);
    const binder = output.fields.find((field) => field.slot === 'as');
    if (binder) {
      if (available.has(binder.value.v)) throw new Error(`Reused graph output id in ${rule.id}`);
      available.set(binder.value.v, id);
    }
    return id;
  });
  if (new Set(ids).size !== ids.length) throw new Error(`Duplicate graph output in ${rule.id}`);
  return outputs.map((output, position) => {
    const attrs = {};
    const words = new Map();
    for (const { slot, value } of output.fields) {
      if (slot === 'as' || slot === 'at') continue;
      if (slot.startsWith('words.')) {
        const field = slot.slice(6);
        if (!words.has(field)) words.set(field, []);
        words.get(field).push(...[bound(available, value, rule.id)].flat());
        continue;
      }
      const refs = slot.startsWith('refs.');
      const strings = slot.startsWith('strings.');
      const atoms = slot.startsWith('atoms.');
      const ref = slot.startsWith('ref.');
      const string = slot.startsWith('string.');
      const field = refs ? slot.slice(5) : strings ? slot.slice(8) : atoms ? slot.slice(6) : ref ? slot.slice(4) : string ? slot.slice(7) : slot;
      const actual = bound(available, value, rule.id);
      if ((refs || strings || atoms) !== Array.isArray(actual)) throw new Error(`Unexpected list shape for ${slot} in ${rule.id}`);
      const items = refs || strings || atoms ? actual : [actual];
      const kind = refs || ref ? 'ref' : strings || string ? 'string' : atoms ? 'atom' : value.kind === 'var' ? null : value.kind;
      if (items.length) (attrs[field] ??= []).push(...items.map((item) => writeVal(item, kind)));
    }
    for (const [field, parts] of words) {
      if (field in attrs) throw new Error(`Mixed word and value output for ${field} in ${rule.id}`);
      attrs[field] = [writeVal(parts.map((part) => part.trim()).filter(Boolean).join(' '), 'string')];
    }
    const id = ids[position];
    const previous = active.get(id);
    const update = position >= rule.emit.length;
    if (update && previous.type !== output.type) throw new Error(`Graph update ${rule.id} changes the type of ${id}`);
    return { id, type: output.type, attrs: update ? { ...previous.attrs, ...attrs } : attrs };
  });
}

function factKey(wire, cache) {
  if (!cache.has(wire)) cache.set(wire,
    JSON.stringify([wire.type, Object.entries(wire.attrs).sort(([a], [b]) => a.localeCompare(b))]));
  return cache.get(wire);
}

function typeIndex(active, decoded) {
  const index = new Map();
  index.byId = active;
  index.byField = new Map();
  index.decoded = decoded;
  index.revision = 0;
  index.changedAt = new Map();
  for (const node of active.values()) {
    if (!index.has(node.type)) index.set(node.type, []);
    index.get(node.type).push(node);
  }
  return index;
}

function snapshotIndex(index) {
  return Object.assign(new Map(index), {
    byId: new Map(index.byId),
    byField: new Map(index.byField),
    decoded: index.decoded,
  });
}

function updateIndex(index, firing) {
  const removed = new Set(firing.consumed);
  const changed = new Map();
  for (const id of removed) changed.set(index.byId.get(id).type, []);
  for (const wire of firing.produced) {
    if (!changed.has(wire.type)) changed.set(wire.type, []);
    changed.get(wire.type).push(wire);
  }
  index.revision++;
  for (const [type, additions] of changed) {
    const surviving = (index.get(type) ?? []).filter(wire => !removed.has(wire.id));
    index.set(type, surviving.concat(additions));
    index.byField.delete(type);
    index.changedAt.set(type, index.revision);
  }
}

// Index only already-bound scalar equality. Literal selectors retain their
// case-insensitive matching, and virtual projections keep their own semantics.
// Changes replace each affected type's indexed facts, so the earlier snapshot
// used by collections and negative guards keeps its original candidates.
function candidates(index, { type, fields }, binding, count) {
  let selected = index.get(type) ?? [];
  for (const { slot, operator, value } of fields) {
    if (operator !== 'equal' || value.kind !== 'var' || !binding.has(value.v)) continue;
    const wanted = binding.get(value.v);
    if (typeof wanted !== 'string') continue;
    if (slot === 'id') {
      const node = index.byId.get(wanted);
      return node?.type === type ? [node] : [];
    }
    if (/^(first|last|count|all|rest|next|fold|length|field)\./u.test(slot)) continue;
    if (!index.byField.has(type)) index.byField.set(type, new Map());
    const keys = index.byField.get(type);
    if (!keys.has(slot)) {
      const values = new Map();
      for (const fact of index.get(type) ?? []) {
        count?.();
        for (const scalar of new Set(decodedValues(fact, slot, index.decoded))) {
          if (!values.has(scalar)) values.set(scalar, []);
          values.get(scalar).push(fact);
        }
      }
      keys.set(slot, values);
    }
    const bucket = keys.get(slot).get(wanted) ?? [];
    if (bucket.length < selected.length) selected = bucket;
    if (selected.length <= 1) break;
  }
  return selected;
}

function* matchingWires(index, condition, binding, count = () => {}) {
  for (const wire of candidates(index, condition, binding, count)) {
    count();
    for (const extended of onFact(wire, condition.fields, binding, 0, index.decoded, count)) {
      count();
      yield { wire, binding: extended };
    }
  }
}

function collectionInventory(pattern, earlier, active, binding, count) {
  const { type, fields, project } = pattern;
  const ids = [];
  for (const wire of candidates(earlier, pattern, binding, count)) {
    count?.();
    if (onFact(wire, fields, binding, 0, earlier.decoded, count).next().done) continue;
    if (active.get(wire.id) !== wire) return null;
    ids.push(wire.id);
  }
  ids.sort();
  if (!project) return { ids, values: ids };
  const values = new Set();
  for (const id of ids) {
    const attrs = active.get(id).attrs;
    if (!Object.hasOwn(attrs, project)) continue;
    for (const raw of attrs[project]) {
      count?.();
      const { kind, v } = readVal(raw);
      if (kind !== 'ref' || !v) throw new Error(`Collection project ${type}.${project} requires reference values`);
      values.add(v);
    }
  }
  return { ids, values: [...values].sort() };
}

// Collections read one complete stratum. A subsequent stratum can aggregate
// facts emitted by an earlier one, independent of declaration or firing order.
function collectWitnesses(patterns, earlier, active, binding, witnesses) {
  for (const pattern of patterns) {
    const { fields, target, minimum, maximum } = pattern;
    if (binding.has(target)) throw new Error(`Reused collection variable ?${target}`);
    for (const field of fields) {
      const variables = field.pair ?? field.slice ?? [field.value];
      for (const value of variables) {
        if (value.kind === 'var' && !binding.has(value.v)) throw new Error(`Unbound collection filter ?${value.v}`);
      }
    }
    const inventory = collectionInventory(pattern, earlier, active, binding);
    if (!inventory || inventory.values.length < minimum || inventory.values.length > maximum) return false;
    binding.set(target, inventory.values);
    witnesses.push(...inventory.ids);
  }
  return true;
}

function activate(state, index, earlier, active, addressScope, keys) {
  const { rule, fired } = state;
  // A cursor yields the same ordered matches until a positive input or a
  // collection witness changes. Negative guards only read the earlier snapshot.
  if (!state.matches || state.reads.some(type => index.changedAt.get(type) > state.revision)) {
    state.matches = join(index, rule.when, new Map());
    state.revision = index.revision;
  }
  for (let next = state.matches.next(); !next.done; next = state.matches.next()) {
    const match = next.value;
    const binding = rule.collect?.length ? new Map(match.binding) : match.binding;
    const ambiguous = nonscalarBindings.get(match.binding);
    if (binding !== match.binding && ambiguous) nonscalarBindings.set(binding, new Set(ambiguous));
    const witnesses = [...match.witnesses];
    if (!collectWitnesses(rule.collect ?? [], earlier, active, binding, witnesses)) continue;
    if (rule.unless.some((guard) => !join(earlier, [guard], binding).next().done)) continue;
    const key = JSON.stringify([...binding].sort(([a], [b]) => a.localeCompare(b)));
    if (fired.has(key)) continue;
    const consumed = [...new Set(rule.consume.map((key) => bound(binding, { kind: 'var', v: key }, rule.id)))];
    if (consumed.some((id) => !active.has(id) || !witnesses.includes(id))) {
      throw new Error(`Graph rule ${rule.id} can only consume matched facts`);
    }
    const produced = prepareOutputs(rule, binding, key, active, witnesses, addressScope);
    const known = new Set([...active.values()].filter((wire) => !consumed.includes(wire.id)).map(wire => factKey(wire, keys)));
    const fresh = [];
    // A named output owns an address and can be referenced from other emitted
    // nodes. Unnamed facts with equal content do not need a second identity.
    for (const [position, wire] of produced.entries()) {
      const key = factKey(wire, keys);
      const replaced = active.get(wire.id);
      const output = rule.emit[position];
      if (replaced && (!output || output.fields.some(({ slot }) => slot === 'at'))) {
        if (factKey(replaced, keys) === key && !consumed.includes(wire.id)) continue;
        // Record replacement as an attributed consumption and production.
        // The primitive coalesces the two into a wave rewrite.
        if (!consumed.includes(wire.id)) consumed.push(wire.id);
        fresh.push(wire);
        continue;
      }
      const named = output.fields.some((field) => field.slot === 'as');
      if (!named && known.has(key)) continue;
      known.add(key);
      fresh.push(wire);
    }
    fired.add(key);
    if (consumed.length || fresh.length) return { rule: rule.id, stage: rule.stage, witnesses, consumed, produced: fresh };
  }
  return null;
}

function applyFiring(active, firing) {
  for (const id of firing.witnesses) {
    if (!active.has(id)) throw new Error(`Unknown graph firing witness ${id}`);
  }
  for (const id of firing.consumed) {
    if (!active.delete(id)) throw new Error(`Unknown consumed graph node ${id}`);
  }
  for (const wire of firing.produced) {
    if (active.has(wire.id)) throw new Error(`Duplicate graph node id ${wire.id}`);
    active.set(wire.id, wire);
  }
}

function initialMap(input) {
  const active = new Map(input.map((wire) => [wire.id, wire]));
  if (active.size !== input.length) throw new Error('Duplicate graph input ids');
  return active;
}

/** Inspect one fixed graph stratum using the interpreter's selector semantics. */
export function graphRuleSnapshot(wires, earlierWires = wires) {
  const active = initialMap(wires);
  const decoded = new WeakMap();
  const index = typeIndex(active, decoded);
  const earlier = earlierWires === wires ? index : typeIndex(initialMap(earlierWires), decoded);
  return {
    match(condition, binding, count, anchor) {
      if (anchor === undefined) return matchingWires(index, condition, binding, count);
      const wire = active.get(anchor);
      return (function* () {
        count();
        if (wire?.type !== condition.type) return;
        for (const extended of onFact(wire, condition.fields, binding, 0, decoded, count)) {
          yield { wire, binding: extended };
        }
      })();
    },
    guard: (condition, binding, count) => matchingWires(earlier, condition, binding, count),
    collect: (pattern, binding, count) => collectionInventory(pattern, earlier, active, binding, count),
    get: id => active.get(id),
    fork(binding) {
      const copy = new Map(binding);
      const ambiguous = nonscalarBindings.get(binding);
      if (ambiguous) nonscalarBindings.set(copy, new Set(ambiguous));
      return copy;
    },
  };
}

export function runGraphProgram(input, rules, { maxFirings = 2000, addressScope } = {}) {
  const active = initialMap(input);
  const firings = [];
  const decoded = new WeakMap();
  const keys = new WeakMap();
  const index = typeIndex(active, decoded);
  const stages = [...new Set(rules.map((rule) => rule.stage))].sort((a, b) => a - b);
  for (const stage of stages) {
    const current = rules.filter((rule) => rule.stage === stage).map(rule => ({
      rule, fired: new Set(), reads: [...new Set([...rule.when, ...(rule.collect ?? [])].map(({ type }) => type))],
    }));
    const earlier = snapshotIndex(index);
    let changed;
    do {
      changed = false;
      // One firing per enabled rule per round. Earlier rules cannot exhaust
      // a chain before the others get a chance to run.
      for (const state of current) {
        const firing = activate(state, index, earlier, active, addressScope, keys);
        if (!firing) continue;
        if (firings.length >= maxFirings) throw new ExecutionLimit('Graph rule firing limit exceeded', 'graph_firings');
        updateIndex(index, firing);
        applyFiring(active, firing);
        firings.push(firing);
        changed = true;
      }
    } while (changed);
  }
  return { wires: [...active.values()], firings };
}

export function replayGraphFirings(input, firings) {
  const active = initialMap(input);
  for (const firing of firings) applyFiring(active, firing);
  return [...active.values()];
}

// A scheduled matching wire can only read the facts listed in its inputs.
// Its rule firings are provenance for an atomic patch into the next wave.
export function graphRulePrimitive(rules, options) {
  return {
    reads: new Set(rules.flatMap((rule) => [...rule.when, ...rule.unless, ...(rule.collect ?? [])].map((selector) => selector.type))),
    execute(input, node) {
      // Each interpreter reconstructs its own proof addresses. Explicit
      // references and update targets keep the original circuit identity.
      const { wires, firings } = runGraphProgram(input, rules,
        { ...options, ...(node && { addressScope: attrFirst(node, 'stage') }) });
      const previous = new Map(input.map((wire) => [wire.id, wire]));
      const current = new Set(wires.map((wire) => wire.id));
      return {
        add: wires.filter((wire) => !previous.has(wire.id)),
        rewrite: wires.filter((wire) => previous.has(wire.id) && previous.get(wire.id) !== wire),
        retract: input.filter((wire) => !current.has(wire.id)).map((wire) => wire.id),
        evidence: firings,
      };
    },
  };
}
