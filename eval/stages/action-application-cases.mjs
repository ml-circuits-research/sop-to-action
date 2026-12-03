import { readFileSync } from 'node:fs';
import { attrFirst, attrValues, formatSop, parseSop } from '../../src/core/sop.mjs';
import { lexicalSpans } from '../../src/nlu/lexical-spans.mjs';
import { verifyActionLayout } from '../../src/runtime/action-layout.mjs';
import { parseExpressionIr } from '../../src/runtime/expression-ir.mjs';

const q = JSON.stringify;
const join = (...sop) => sop.filter(Boolean).join('\n');
const refs = (field, ids) => ids.map(id => ` ${field}=$${id}`).join('');
function defaults(file) {
  return parseSop(readFileSync(new URL(`../../knowledge/preferences/defaults/${file}.sop`, import.meta.url), 'utf8'));
}
const expressionPolicy = defaults('expression-grammar');
const appPolicies = [...defaults('action-application'), ...defaults('action-layout')];
const cases = [];
function example(stage, name, input, expected) {
  cases.push({ stage, family: 'action-application', id: `${stage}/action-application/${name}`, input, expected });
}

function fixture({ verb, object, marker, target, family, operation, frame, map, direct, marked, reversed = false, profile = '',
  objectHead = object, targetHead = target, extraSyntax = [], actionFields = '', delimiter = '' }) {
  const quoted = family === 'text';
  const tail = marked ? ` ${marker} ${quoted ? q(target) : target}` : '';
  const text = `${verb}${delimiter} ${quoted ? q(object) : object}${tail}.`;
  const syntax = join(
    `@act syntax.clause form=imperative verb=${q(verb)} complement=$object${actionFields}`,
    `@object syntax.nominal head=${q(objectHead)}`,
    marked && `@edge syntax.relation marker=${q(marker)} from=$act to=$target`,
    marked && `@target syntax.nominal head=${q(targetHead)}`,
    ...extraSyntax,
  );
  const spans = lexicalSpans('turn.input', text, syntax);
  const alignment = (owner, field) => spans.find(span => attrFirst(span, 'source') === owner && attrFirst(span, 'field') === field).id;
  const header = [alignment('act', 'verb'), ...(marked ? [alignment('edge', 'marker')] : [])];
  const args = marked ? ['arg.1', 'arg.2'] : ['arg.1'];
  const codec = quoted ? 'quoted' : 'field';
  const objectAnchor = alignment('object', 'head');
  const targetAnchor = marked && alignment('target', 'head');
  const argumentAnchors = [objectAnchor, ...(marked ? [targetAnchor] : [])];
  const inspected = quoted ? spans.filter(span => ![...header, ...argumentAnchors].includes(span.id)) : [];
  const descriptor = join(
    `@arg.1 tool.action_argument_source role=$${direct} owner=$object anchor=$${alignment('object', 'head')} codec=${codec}`,
    marked && `@arg.2 tool.action_argument_source role=$${marked} owner=$target anchor=$${alignment('target', 'head')} codec=${codec}`,
  );
  const base = join(syntax, `@turn.input turn.input text=${q(text)}`, formatSop(spans), profile);
  const inputs = [...new Set(['turn.input', 'action.layout.default', 'act', ...args,
    ...header, direct, ...(marked ? [marked] : []), 'object', ...(marked ? ['target'] : []),
    objectAnchor, ...(marked ? [targetAnchor, 'edge'] : []), ...inspected.flatMap(span => [span.id, attrFirst(span, 'source')])])];
  const query = id => `@${id} tool.verify_action_layout turn=$turn.input action=$act policy=$action.layout.default`
    + refs('header', header) + refs('inspect', inspected.map(span => span.id)) + refs('argument', args) + refs('input', inputs);
  const handoff = (id, scope) => {
    const [call] = parseSop(query(id));
    const available = [...parseSop(join(base, descriptor)), ...appPolicies];
    const output = verifyActionLayout(inputs.map(id => available.find(wire => wire.id === id)), call).add;
    const [layout] = output;
    const [first, second] = output.filter(wire => wire.type === 'tool.action_source_value');
    const receipt = `@receipt.${id} exec.receipt scope=${scope} operation=tool.verify_action_layout activation=${id}`
      + output.map(wire => ' writes=' + wire.id).join('');
    return { native: join(formatSop([call, ...output]), receipt), layout, first, second };
  };
  const original = handoff('layout.initial', 'syntax_to_semantics');
  const recheck = handoff('layout.rechecked', 'expression_analysis');
  const [first, second] = reversed ? ['layout.initial.value.1', 'layout.initial.value.0'] : ['layout.initial.value.0', 'layout.initial.value.1'];
  const authority = `turn=$turn.input clause=$act frame=$${frame} mapping=$${map} query=$layout.initial layout=$${original.layout.id} first=$${first}${marked ? ' second=$' + second : ''}`;
  const seal = `@verified ground.application_verified ${authority} recheck=$${recheck.layout.id} family=${family} operation=${operation} input_text=${q(text)} object=$${original.first.id}${marked ? ' marked=$' + original.second.id : ''}`
    + refs('argument', args) + refs('header', header) + refs('inspect', inspected.map(span => span.id)) + refs('input', inputs);
  const values = [original.first, original.second].filter(Boolean).map((wire, index) => ({
    ...wire, id: `value.proof.${index + 1}`, type: 'ground.application_value_proof',
    attrs: { origin: ['$' + wire.id], ...wire.attrs },
  }));
  const lexicalOwners = new Map(parseSop(syntax).map(wire => [wire.id, wire]));
  const anchors = spans.map((wire, index) => ({
    id: `anchor.proof.${index + 1}`, type: 'ground.application_anchor_proof',
    attrs: {
      ...wire.attrs, origin: ['$' + wire.id], query: ['$layout.initial'], layout: ['$' + original.layout.id],
      owner_value: lexicalOwners.get(attrFirst(wire, 'source')).attrs[attrFirst(wire, 'field')],
    },
  }));
  return {
    base, descriptor,
    analysisInput: join(base, descriptor, original.native),
    validationInput: join(base, descriptor, original.native, recheck.native),
    seal: join(seal, formatSop([...values, ...anchors])),
    authority: '@authority ground.application_authority ' + authority,
    provided: [
      { wire: original.first, value: object },
      ...(marked ? [{ wire: original.second, value: target }] : []),
    ],
  };
}

function numericOperand({ wire, value }, index, turn) {
  const start = attrFirst(wire, 'start');
  const end = attrFirst(wire, 'end');
  const common = `turn=$turn.input start=${start} end=${end} text=${q(value)}`;
  const request = `@expr.${index} ground.expression source=$act input=$expression.english presentation=plain application_value=$${wire.id} ${common}`;
  const available = [turn, ...expressionPolicy];
  const [query] = parseSop(`@parse.${index} tool.parse_expression_ir grammar=$expression.english ${common}` + refs('input', available.map(wire => wire.id)));
  const output = parseExpressionIr(available, query).add;
  const result = output.find(wire => wire.type === 'expr.parse_result');
  const receipt = `@receipt.parse.${index} exec.receipt scope=expression_analysis operation=tool.parse_expression_ir activation=${query.id}`
    + output.map(wire => ' writes=' + wire.id).join('');
  const root = attrFirst(result, 'root');
  const verified = `@expr.seal.${index} ground.expression_verified request=$expr.${index} result=$${result.id} query=$${query.id} root=$${root} source=$act grammar=$expression.english ${common}`
    + ['node', 'token'].map(field => refs(field, attrValues(result, field))).join('');
  const proofs = output.filter(wire => ['expr.node', 'expr.token'].includes(wire.type)).map(wire => ({
    id: 'proof.' + wire.id, type: 'ground.expression_' + wire.type.slice(5) + '_proof',
    attrs: { ...wire.attrs, result: ['$' + result.id], origin: ['$' + wire.id] },
  }));
  return join(request, formatSop([query, ...output, ...proofs]), receipt, verified);
}

const textFrame = {
  verb: 'Count', object: 'ab', marker: 'in', target: 'abab',
  family: 'text', operation: 'count', frame: 'action.count', map: 'action.count.ports',
  direct: 'action.count.needle', marked: 'action.count.haystack', reversed: true,
};
export function verifiedCountApplication(object, target) {
  const handoff = fixture({ ...textFrame, object, target });
  return join(handoff.validationInput, handoff.seal);
}

export function verifiedRepeatApplication(object, delimiter = '') {
  const handoff = fixture({
    verb: 'Repeat', object, family: 'text', operation: 'repeat', frame: 'action.repeat',
    map: 'action.repeat.ports', direct: 'action.repeat.payload', delimiter,
  });
  return join(handoff.validationInput, handoff.seal);
}

const textFixture = fixture(textFrame);
const nominalPhrases = join(
  '@needle.phrase sem.nominal_phrase turn=$turn.input root=$object governor=$act role=complement text="ab"',
  '@source.phrase sem.nominal_phrase turn=$turn.input root=$target governor=$edge role=relation_target text="abab"',
);
const quotedLayout = join(
  textFixture.descriptor, nominalPhrases,
  '@layout tool.action_layout_result turn=$turn.input status=verified value=$needle value=$haystack',
  '@needle tool.action_source_value role=$action.count.needle owner=$object text="ab" argument=$arg.1',
  '@haystack tool.action_source_value role=$action.count.haystack owner=$target text="abab" argument=$arg.2',
);
const unownedCommand = '@other syntax.clause form=imperative verb="Translate"';
example('syntax_to_semantics', 'opaque-operands', textFixture.base, quotedLayout);
example('syntax_to_semantics', 'extra-syntax-stays-pending-after-byte-layout',
  join(textFixture.base, unownedCommand), quotedLayout);
example('expression_validation', 'seal-exact-layout', textFixture.validationInput, textFixture.seal);
example('expression_validation', 'changed-needle-cannot-seal', textFixture.validationInput.replace('container_end=10 text="ab"', 'container_end=10 text="a"'), '');

const textGoal = '@goal plan.text_goal source=$turn.input syntax=$act mode=count text="abab" argument="ab"';
example('syntax_to_plan', 'count-maps-source-and-needle',
  join(textFixture.validationInput, textFixture.seal), textGoal);
example('syntax_to_plan', 'unowned-extra-command',
  join(textFixture.validationInput, textFixture.seal, unownedCommand), '');
example('syntax_to_plan', 'byte-layout-without-seal-stays-open', textFixture.validationInput, '');

const interior = fixture({
  ...textFrame, object: 'fern', target: 'fern then fern', targetHead: 'fern', actionFields: ' modifier="then"',
  extraSyntax: [
    '@echo syntax.nominal head="fern"',
    '@inner syntax.relation from=$target to=$echo',
  ],
});
const interiorGoal = '@goal plan.text_goal source=$turn.input syntax=$act mode=count text="fern then fern" argument="fern"';
example('syntax_to_plan', 'literal-owned-outer-modifier-and-inner-relation',
  join(interior.validationInput, interior.seal), interiorGoal);
example('syntax_to_plan', 'cross-quote-relation-keeps-application-open',
  join(interior.validationInput.replace('from=$target to=$echo', 'from=$object to=$echo'), interior.seal), '');
example('syntax_to_plan', 'missing-outer-field-occurrence-keeps-application-open',
  join(interior.validationInput.replace('modifier="then"', 'modifier="then" modifier="after"'), interior.seal), '');

const divideFrame = {
  verb: 'Divide', object: '24', marker: 'by', target: '6',
  family: 'arithmetic', operation: 'divide', frame: 'action.divide', map: 'action.divide.ports',
  direct: 'action.divide.dividend', marked: 'action.divide.divisor',
};
const divide = fixture(divideFrame);
example('expression_analysis', 'numeric-roles-parse-independent-intervals', divide.analysisInput, join(
  '@left.expr expr.parse_result status=parsed root=$left.node token=$left.token node=$left.node',
  '@right.expr expr.parse_result status=parsed root=$right.node token=$right.token node=$right.node',
  '@left.token expr.token kind=literal text="24" literal="24"',
  '@right.token expr.token kind=literal text="6" literal="6"',
  '@left.node expr.node kind=literal literal="24" token=$left.token',
  '@right.node expr.node kind=literal literal="6" token=$right.token',
));

// A novel declared verb and reversed map use the existing geometry, per-role
// parser and arithmetic compiler; subtract makes the port order observable.
const testProfile = join(
  '@test.operation.first sem.action_role_spec role=removed port=object codec=field',
  '@test.operation.second sem.action_role_spec role=base port=marked codec=field marker="away" governor=action',
  '@test.operation.ports sem.action_port_map family=arithmetic operation=subtract first=$test.operation.second second=$test.operation.first',
  '@test.operation sem.action_frame verb="trim" object=$test.operation.first marked=$test.operation.second mapping=$test.operation.ports layout_policy=$action.layout.default',
);
const transfer = fixture({
  verb: 'Trim', object: '6', marker: 'away', target: '24', family: 'arithmetic', operation: 'subtract', frame: 'test.operation',
  map: 'test.operation.ports', direct: 'test.operation.first', marked: 'test.operation.second', reversed: true, profile: testProfile,
});
const [turn] = parseSop(transfer.base).filter(wire => wire.type === 'turn.input');
const mathHandoff = join(transfer.validationInput, transfer.seal,
  ...transfer.provided.map((value, index) => numericOperand(value, index, turn)));
const tree = join(
  '@first plan.arithmetic_node op=literal literal="24"',
  '@second plan.arithmetic_node op=literal literal="6"',
  '@root plan.arithmetic_node op=subtract left=$first right=$second',
);
const mathGoal = '@goal plan.arithmetic_goal root=$root presentation=plain';
example('syntax_to_plan', 'new-frame-policy-selects-noncommuting-port-order', mathHandoff, join(tree, mathGoal));
example('syntax_to_plan', 'single-number-role-cannot-allocate-nodes',
  join(transfer.validationInput, transfer.seal, numericOperand(transfer.provided[0], 0, turn)), '');
const compiled = join(mathHandoff, formatSop([...appPolicies, ...expressionPolicy]), transfer.authority, tree, mathGoal + ' source=$authority');
const step = '@step plan.arithmetic_step goal=$goal root=$root presentation=plain';
example('plan_refinement', 'selected-action-keeps-ordered-root', compiled, step);
const pending = join(
  '@value.1 tool.arithmetic_value status=pending',
  '@value.2 tool.arithmetic_value status=pending',
  '@value.root tool.arithmetic_value status=pending root=true',
);
const calls = join(
  '@call.1 tool.arithmetic op=literal literal="24" output=$value.1',
  '@call.2 tool.arithmetic op=literal literal="6" output=$value.2',
  '@call.root tool.arithmetic op=subtract input=$value.1 input=$value.2 output=$value.root root=true',
);
example('plan_to_tool', 'native-operands-preserve-declared-order', join(compiled, step), join(pending, calls));
example('tool_execution', 'subtract-in-declared-order', join(pending, calls), join(
  '@first tool.arithmetic_value status=found value="24"',
  '@second tool.arithmetic_value status=found value="6"',
  '@result tool.arithmetic_value status=found value="18" root=true',
));

export const actionApplicationCases = cases;
