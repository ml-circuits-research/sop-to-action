import { isDeepStrictEqual } from 'node:util';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { loadGraphRules, runGraphProgram } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, readVal } from '../../kernel/src/sop.mjs';
import { governingArgumentType, projectGoverningArguments } from './governing-arguments.mjs';
import { interpretGoverningSemanticGoals } from './governing-goals.mjs';
import { isNominalQuantifierProjection, nominalQuantifierEntryType, nominalQuantifierType, projectNominalQuantifiers, withoutNominalQuantifiers } from './nominal-quantifiers.mjs';

const knowledgeFile = path => new URL('../../../knowledge/' + path, import.meta.url);
const rules = loadGraphRules(knowledgeFile('stages/semantic-outcome/rules.sop'));
const validator = new SchemaValidator([
  ...[
    'syntax/lexical-span', 'semantic/command-candidate', 'semantic/command-roles',
    'semantic/question-goal', 'semantic/governing-goals', 'semantic/interpretation-outcome', 'semantic/nominal-quantifier',
  ].map(path => knowledgeFile('schema/' + path + '.sop')),
  new URL('../../../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url),
]);
const outcomeType = 'sem.interpretation_outcome';
const inputType = 'ground.semantic_interpretation_input';
const inputId = 'semantic_outcome.input';
const governingTypes = new Set(['sem.governing_request', 'sem.governing_dependent', governingArgumentType]);
const sourceTypes = new Set([
  'turn.lexical_span', 'sem.request_goal', 'sem.command_candidate', 'sem.question_candidate', nominalQuantifierType, nominalQuantifierEntryType, ...governingTypes,
]);

function validate(wires, referenceWires) {
  const result = validator.validate(wires, { referenceWires, strictUnknownTypes: true });
  if (!result.ok) throw new TypeError('Invalid semantic interpretation circuit: ' + result.violations[0].kind);
}

function validateGoverningProjection(input) {
  const observed = input.filter(wire => governingTypes.has(wire.type));
  if (!observed.length) return;
  const original = input.filter(wire => !governingTypes.has(wire.type)
    && wire.type !== 'sem.request_goal' && wire.type !== outcomeType);
  const base = interpretGoverningSemanticGoals(original).circuit.wires;
  const hasArguments = observed.some(wire => wire.type === governingArgumentType || wire.attrs.argument);
  const expected = hasArguments ? projectGoverningArguments(base) : base;
  if (!isDeepStrictEqual(observed, expected.slice(original.length))) {
    throw new TypeError('Governing goal requires the original source and dependent evidence');
  }
}

// Takes the finished projections of one trusted current-turn semantic circuit.
export function projectInterpretationOutcome(circuit) {
  const input = Array.isArray(circuit) ? circuit : circuit.wires;
  const byId = new Map(input.map(wire => [wire.id, wire]));
  const turns = input.filter(wire => wire.type === 'turn.input');
  if (byId.size !== input.length || turns.length !== 1) {
    throw new TypeError('Semantic interpretation requires unique addresses and one current turn');
  }
  const [turn] = turns;
  const values = turn.attrs?.text ?? [];
  let source;
  try {
    if (values.length === 1) source = readVal(values[0]);
  } catch {
    // A malformed quoted value cannot establish a current source.
  }
  if (source?.kind !== 'string') throw new TypeError('Semantic interpretation requires exactly one current source text');
  const syntax = input.filter(wire => wire.type.startsWith('syntax.'));
  validate([...syntax, ...input.filter(wire => sourceTypes.has(wire.type))], input);
  for (const wire of input) {
    if (wire.type === 'turn.lexical_span' && attrFirst(wire, 'turn') !== turn.id) {
      throw new TypeError('Lexical evidence must belong to the current turn');
    }
    if (wire.type !== 'sem.request_goal') continue;
    const candidate = byId.get(attrFirst(wire, 'candidate'));
    const clause = attrFirst(wire, 'clause');
    if (attrFirst(wire, 'turn') !== turn.id || attrFirst(candidate, 'turn') !== turn.id
        || attrFirst(candidate, 'clause') !== clause) {
      throw new TypeError('Goal evidence must agree on the current turn and clause');
    }
    const verbSpan = byId.get(attrFirst(candidate, 'verb_span'));
    const start = Number(attrFirst(verbSpan, 'start'));
    const end = Number(attrFirst(verbSpan, 'end'));
    if (attrFirst(verbSpan, 'source') !== clause || attrFirst(verbSpan, 'field') !== 'verb'
        || !Number.isSafeInteger(start) || !Number.isSafeInteger(end)
        || start < 0 || start >= end || end > source.v.length
        || source.v.slice(start, end) !== attrFirst(verbSpan, 'text')) {
      throw new TypeError('Goal evidence requires an exact current verb span');
    }
  }
  validateGoverningProjection(input);
  const quantifiers = input.filter(isNominalQuantifierProjection);
  if (quantifiers.length) {
    const derived = projectNominalQuantifiers(withoutNominalQuantifiers(input)).filter(isNominalQuantifierProjection);
    if (!isDeepStrictEqual(quantifiers, derived)) {
      throw new TypeError('Nominal quantifier requires the original owned source evidence');
    }
  }

  const existing = input.filter(wire => wire.type === outcomeType);
  const seed = input.filter(wire => wire.type !== outcomeType);
  if (byId.has(inputId) || input.some(wire => wire.type === inputType)) {
    throw new TypeError('Semantic interpretation inventories its own input');
  }
  const scope = new Circuit().makeWire(inputId, inputType, { turn: turn.id, syntax: syntax.map(wire => wire.id) },
    { turn: 'ref', syntax: 'ref' });
  const { wires } = runGraphProgram([...seed, scope], rules, { addressScope: 'semantic_outcome' });
  const outcomes = wires.filter(wire => wire.type === outcomeType);
  if (outcomes.length !== 1 || (existing.length && !isDeepStrictEqual(existing, outcomes))) {
    throw new TypeError('Invalid or conflicting semantic interpretation outcome');
  }
  validate(outcomes, wires);
  return new Circuit([...seed, ...outcomes]);
}
