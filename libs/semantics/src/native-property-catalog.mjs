import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { attrFirst as field, attrValues, parseSop } from '../../kernel/src/sop.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';

const knowledge = name => new URL('../../../knowledge/' + name + '.sop', import.meta.url);
const read = name => parseSop(readFileSync(knowledge(name), 'utf8'));
const key = declaration => JSON.stringify([field(declaration, 'predicate'), field(declaration, 'head')]);
const validator = new SchemaValidator(['semantic/relation-evidence', 'semantic/native-relation-evidence']
  .map(name => knowledge('schema/' + name)));
const fold = text => text.toLowerCase();
const lexicalFields = ['head', 'predicate', 'namespace', 'source'];
const matches = (a, b, keys) => keys.every(key => field(a, key) === field(b, key));

export const curatedNativePropertyLexicon = read('stages/relation-evidence/lexicon');
export const nativePropertyOrientations = read('stages/native-relation-evidence/orientation');
const authorized = new Map(nativePropertyOrientations.map(wire => [key(wire), wire]));
const byId = (a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
const exactTuple = wire => JSON.stringify([fold(field(wire, 'head')), ...lexicalFields.slice(1).map(slot => field(wire, slot))]);

/** Prefer curated provenance only when declarations express the very same surface and property tuple. */
export function mergeNativePropertyDeclarations(curated, indexed) {
  const unique = new Map();
  for (const wire of [...curated.toSorted(byId), ...indexed.toSorted(byId)]) {
    const tuple = exactTuple(wire);
    if (!unique.has(tuple)) unique.set(tuple, wire);
  }
  return [...unique.values()];
}
const lookupType = 'sem.native_property_lookup';
const defaultType = 'sem.native_property_lookup_default';
const lookupConfiguration = read('stages/native-relation-evidence/property-lookup');
for (const wire of lookupConfiguration) {
  for (const tokens of Object.values(wire.attrs)) Object.freeze(tokens);
  Object.freeze(wire.attrs);
  Object.freeze(wire);
}
const [defaultLookup, ...otherDefaults] = lookupConfiguration.filter(wire => wire.type === defaultType);
const lookupWires = lookupConfiguration.filter(wire => wire.type === lookupType);
const byCatalog = new Map(lookupWires.map(wire => [field(wire, 'catalog'), wire]));
const authoredIds = new Set(curatedNativePropertyLexicon.map(wire => wire.id));
const curatedByHead = Map.groupBy(curatedNativePropertyLexicon, wire => fold(field(wire, 'head')));
if (authorized.size !== nativePropertyOrientations.length || !validator.validate(nativePropertyOrientations, { strictUnknownTypes: true }).ok) {
  throw new Error('Invalid native property orientation policy');
}
if (!defaultLookup || otherDefaults.length || byCatalog.size !== lookupWires.length
    || lookupConfiguration.length !== lookupWires.length + 1
    || new Set(lookupConfiguration.map(wire => wire.id)).size !== lookupConfiguration.length
    || !validator.validate(lookupConfiguration, { strictUnknownTypes: true, referenceWires: nativePropertyOrientations }).ok) {
  throw new Error('Invalid native property lookup policies');
}
const defaultPolicy = lookupWires.find(wire => wire.id === field(defaultLookup, 'policy'));
const compiled = new WeakMap();

export function nativePropertyLookup(catalog) {
  if (catalog === undefined) return defaultPolicy;
  const policy = byCatalog.get(catalog);
  if (!policy) throw new TypeError('Unknown native property catalog');
  return policy;
}

function compile(wire) {
  if (compiled.has(wire)) return compiled.get(wire);
  if (wire?.type !== lookupType || !validator.validate([wire], { strictUnknownTypes: true, referenceWires: nativePropertyOrientations }).ok) {
    throw new TypeError('Invalid native property lookup policy');
  }
  const path = field(wire, 'fallback_path');
  if (path.split('/').some(part => !/^[a-zA-Z0-9_-]+$/u.test(part))) throw new TypeError('Unsafe property fallback path');
  const policy = {
    lexemeWorld: field(wire, 'lexeme_world'), orientationWorld: field(wire, 'orientation_world'),
    source: field(wire, 'source'), namespace: field(wire, 'namespace'), idPrefix: field(wire, 'id_prefix'),
    predicatePrefix: field(wire, 'predicate_prefix'), suffix: new RegExp('^(?:' + field(wire, 'suffix_pattern') + ')$', 'u'),
    limit: Number(field(wire, 'limit')), orientations: new Set(attrValues(wire, 'orientation')), path,
  };
  if ([policy.source, policy.namespace, policy.idPrefix, policy.predicatePrefix].some(value => !value.trim())
      || policy.suffix.test('')) throw new TypeError('Invalid native property lookup convention');
  if (lookupWires.includes(wire)) compiled.set(wire, policy);
  return policy;
}

function matchesSource(wire, policy) {
  return field(wire, 'source') === policy.source && field(wire, 'namespace') === policy.namespace;
}

function conforms(wire, policy) {
  if (wire.type !== 'relation.lexeme' || !matchesSource(wire, policy) || authoredIds.has(wire.id)
      || !wire.id.startsWith(policy.idPrefix)) return false;
  const suffix = wire.id.slice(policy.idPrefix.length);
  return policy.suffix.test(suffix) && field(wire, 'predicate') === policy.predicatePrefix + suffix;
}

const trustedLookups = lookupWires.map(compile);
function canonicalIndex(policy) {
  if (policy.index) return policy.index;
  const imported = read(policy.path);
  if (!validator.validate(imported, { strictUnknownTypes: true }).ok || imported.some(wire => !conforms(wire, policy))
      || new Set(imported.map(wire => wire.id)).size !== imported.length) {
    throw new Error('Invalid native property fallback catalog');
  }
  policy.index = Map.groupBy(imported, wire => fold(field(wire, 'head')));
  return policy.index;
}

function lookup(reader, head, policy) {
  const options = { world: policy.lexemeWorld, type: 'relation.lexeme', whereFolded: { head }, limit: policy.limit + 1 };
  const rows = reader?.available ? reader.find(options) : canonicalIndex(policy).get(head) ?? [];
  if (!Array.isArray(rows) || reader?.available && rows.length > options.limit) {
    throw new TypeError('Invalid indexed native property lookup result');
  }
  if (rows.length > policy.limit) return { overflow: true, declarations: [] };
  if (!validator.validate(rows, { strictUnknownTypes: true }).ok
      || rows.some(wire => !conforms(wire, policy) || fold(field(wire, 'head')) !== head)) {
    throw new TypeError('Invalid indexed native property declarations');
  }
  return { overflow: false, declarations: rows };
}

export function selectNativeProperties(wires, reader, lookupWire = nativePropertyLookup()) {
  const policy = compile(lookupWire);
  const heads = new Set(wires.filter(wire => wire.type === 'syntax.nominal')
    .flatMap(wire => attrValues(wire, 'head').map(fold)));
  const overflowHeads = [];
  const matches = [...heads].map(head => {
    const { declarations, overflow } = lookup(reader, head, policy);
    if (overflow) {
      overflowHeads.push(head);
      return [];
    }
    return mergeNativePropertyDeclarations(curatedByHead.get(head) ?? [], declarations);
  });
  // Keep declaration order independent of typed nominal order or SQLite traversal.
  const selected = matches.flat().sort(byId);
  if (new Set(selected.map(wire => wire.id)).size !== selected.length) throw new Error('Duplicate selected property declarations');
  const provenance = reader?.available ? ids => selected.filter(wire => ids.has(wire.id)
    && !authoredIds.has(wire.id)).map(wire => {
    const source = reader.source(policy.lexemeWorld, wire.id);
    if (!source || source.world !== policy.lexemeWorld) throw new TypeError('Indexed Wikidata5M property has no SOP source provenance');
    return { ...source, id: wire.id };
  }) : () => [];
  function orientations(lexemeIds) {
    const unique = new Map();
    for (const wire of selected) {
      if (!lexemeIds.has(wire.id)) continue;
      const declaration = authorized.get(key(wire));
      if (!declaration || !policy.orientations.has(declaration.id) || !hasNativeRelationOrientation(wire, declaration)) continue;
      const indexed = reader?.available ? reader.get?.(policy.orientationWorld, declaration.id) : undefined;
      if (indexed && !isDeepStrictEqual(indexed, declaration)) throw new TypeError('Indexed native orientation policy differs');
      unique.set(declaration.id, indexed ?? declaration);
    }
    return [...unique.values()];
  }
  return { selected, orientations, overflowHeads, matchedHeads: matches.filter(rows => rows.length).length,
    provider: reader?.available ? 'indexed_sop' : 'canonical_sop', provenance };
}

export function hasNativeRelationOrientation(lexeme, grant) {
  if (!lexeme) return false;
  if (!grant) return curatedNativePropertyLexicon.some(wire => matches(wire, lexeme, lexicalFields));
  const installed = authorized.get(key(lexeme));
  return Boolean(installed && matches(grant, installed, ['head', 'predicate', 'direction'])
    && trustedLookups.some(policy => policy.orientations.has(installed.id) && matchesSource(lexeme, policy)
      && field(lexeme, 'predicate').startsWith(policy.predicatePrefix)));
}
