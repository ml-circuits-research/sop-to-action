import { readFileSync } from 'node:fs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { verifyReaderSpans } from './reader-span-evidence.mjs';

const world = name => new URL(`../../../knowledge/stages/nominal-quantifiers/${name}.sop`, import.meta.url);
const rules = loadGraphRules(world('rules'));
const lexicon = parseSop(readFileSync(world('lexicon'), 'utf8'));
const schema = new SchemaValidator([new URL('../../../knowledge/schema/semantic/nominal-quantifier.sop', import.meta.url)]);
const checked = schema.validate(lexicon, { strictUnknownTypes: true });
if (!checked.ok) throw new TypeError('Invalid nominal quantifier lexicon: ' + JSON.stringify(checked.violations[0]));

export const nominalQuantifierType = 'sem.nominal_quantifier';
export const nominalQuantifierEntryType = 'source.nominal_quantifier_word';
const evidenceTypes = new Set([nominalQuantifierType, nominalQuantifierEntryType]);
const goalType = 'sem.request_goal';
const sourceTypes = new Set([
  'turn.passage', 'sem.supplied_directive', 'dialogue.current',
  'syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination',
  'sem.command_candidate', 'sem.governing_request', 'sem.governing_dependent', goalType,
]);

export function isNominalQuantifierProjection(wire) {
  return evidenceTypes.has(wire.type) || (wire.type === goalType && Object.hasOwn(wire.attrs, 'quantifier'));
}

export function withoutNominalQuantifiers(input) {
  return input.filter(wire => !evidenceTypes.has(wire.type)).map(wire => {
    if (!isNominalQuantifierProjection(wire)) return wire;
    const attrs = { ...wire.attrs };
    delete attrs.quantifier;
    return { ...wire, attrs };
  });
}

// Take finished goal roots and original reader evidence. Only reverified reader
// spans, eligible goal evidence and the installed lexicon enter the rule world.
export function projectNominalQuantifiers(input) {
  if (!input.some(wire => wire.type === goalType)) return input;
  const [turn, extra] = input.filter(wire => wire.type === 'turn.input');
  const syntax = input.filter(wire => wire.type.startsWith('syntax.'));
  const spans = input.filter(wire => wire.type === 'turn.lexical_span');
  const verified = extra ? null : verifyReaderSpans(turn, syntax, spans);
  if (!verified) return input;

  const seed = [turn, ...input.filter(wire => sourceTypes.has(wire.type)), ...verified, ...lexicon];
  const { wires } = runGraphProgram(seed, rules, { addressScope: 'nominal_quantifier' });
  const evidence = wires.filter(wire => wire.type === nominalQuantifierType);
  if (!evidence.length) return input;
  const enriched = new Map(wires.filter(wire => wire.type === goalType).map(wire => [wire.id, wire]));
  const entries = new Set(evidence.map(wire => attrFirst(wire, 'entry')));
  return [...input.map(wire => enriched.get(wire.id) ?? wire), ...evidence, ...lexicon.filter(wire => entries.has(wire.id))];
}
