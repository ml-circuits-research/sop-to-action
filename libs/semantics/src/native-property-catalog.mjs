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
const orientationWorld = 'a2.native-relation-evidence';
const authoredIds = new Set(curatedNativePropertyLexicon.map(wire => wire.id));
const curatedByHead = Map.groupBy(curatedNativePropertyLexicon, wire => fold(field(wire, 'head')));
const [graphSource] = curatedNativePropertyLexicon;
if (authorized.size !== nativePropertyOrientations.length || !validator.validate(nativePropertyOrientations, { strictUnknownTypes: true }).ok) {
  throw new Error('Invalid native property orientation policy');
}

let fallback;
function canonicalIndex() {
  if (fallback) return fallback;
  const imported = read('data/wikidata5m/property-names');
  if (!validator.validate(imported, { strictUnknownTypes: true }).ok
      || nativePropertyOrientations.some(grant => !imported.some(wire => key(wire) === key(grant)))) {
    throw new Error('Invalid Wikidata5M property catalog');
  }
  fallback = Map.groupBy(imported, wire => fold(field(wire, 'head')));
  return fallback;
}

function lookup(reader, head) {
  if (!reader?.available) return canonicalIndex().get(head) ?? [];
  const options = { world: 'wikidata5m', type: 'relation.lexeme', whereFolded: { head }, limit: 32 };
  const matchesHead = reader.find(options);
  if (matchesHead.length === options.limit || !validator.validate(matchesHead, { strictUnknownTypes: true }).ok
      || matchesHead.some(wire => wire.type !== 'relation.lexeme' || fold(field(wire, 'head')) !== head
        || !matches(wire, graphSource, ['namespace', 'source'])
        || !/^wikidata5m\.property\.P[1-9][0-9]*$/u.test(wire.id)
        || field(wire, 'predicate') !== 'http://www.wikidata.org/prop/direct/' + wire.id.split('.').at(-1))) {
    throw new TypeError('Invalid indexed Wikidata5M property declarations');
  }
  return matchesHead;
}

export function selectNativeProperties(wires, reader) {
  const heads = new Set(wires.filter(wire => wire.type === 'syntax.nominal')
    .flatMap(wire => attrValues(wire, 'head').map(fold)));
  const matches = [...heads].map(head => mergeNativePropertyDeclarations(curatedByHead.get(head) ?? [], lookup(reader, head)));
  // Keep declaration order independent of typed nominal order or SQLite traversal.
  const selected = matches.flat().sort(byId);
  if (new Set(selected.map(wire => wire.id)).size !== selected.length) throw new Error('Duplicate selected property declarations');
  const provenance = reader?.available ? ids => selected.filter(wire => ids.has(wire.id)
    && !authoredIds.has(wire.id)).map(wire => {
    const source = reader.source('wikidata5m', wire.id);
    if (!source) throw new TypeError('Indexed Wikidata5M property has no SOP source provenance');
    return { id: wire.id, ...source };
  }) : () => [];
  function orientations(lexemeIds) {
    const unique = new Map();
    for (const wire of selected) {
      if (!lexemeIds.has(wire.id)) continue;
      const declaration = authorized.get(key(wire));
      if (!declaration) continue;
      const indexed = reader?.available ? reader.get?.(orientationWorld, declaration.id) : undefined;
      if (indexed && !isDeepStrictEqual(indexed, declaration)) throw new TypeError('Indexed native orientation policy differs');
      unique.set(declaration.id, indexed ?? declaration);
    }
    return [...unique.values()];
  }
  return { selected, orientations, matchedHeads: matches.filter(rows => rows.length).length,
    provider: reader?.available ? 'indexed_sop' : 'canonical_sop', provenance };
}

export function hasNativeRelationOrientation(lexeme, grant) {
  if (!lexeme) return false;
  if (!grant) return curatedNativePropertyLexicon.some(wire => matches(wire, lexeme, lexicalFields));
  const installed = authorized.get(key(lexeme));
  return Boolean(installed && matches(grant, installed, ['head', 'predicate', 'direction'])
    && matches(lexeme, graphSource, ['namespace', 'source']));
}
