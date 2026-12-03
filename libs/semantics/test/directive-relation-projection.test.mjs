import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { preflightGraphRules } from '../../kernel/src/graph-rule-preflight.mjs';
import { graphRulePrimitive, parseGraphRules } from '../../kernel/src/graph-rules.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';
import { attrFirst, attrValues, formatSop, parseSop } from '../../kernel/src/sop.mjs';
import { mergeWireDefaults } from '../../kernel/src/wire-context.mjs';
import { executeWireStage, parseWireStages } from '../../kernel/src/wire-stages.mjs';
import { createSynthesizer } from '../../../src/index.mjs';
import { lexicalSpans } from '../../../src/nlu/lexical-spans.mjs';
import { sourceEnvelope } from '../../../src/nlu/source-envelope.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';

const root = new URL('../../../knowledge/', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const internal = [
  'sem.supplied_directive_shape', 'sem.directive_relation_shape',
  'ground.directive_relation_endpoint', 'ground.directive_relation_owner',
  'ground.directive_relation_edge', 'ground.directive_relation_group',
  'ground.directive_relation_order_conflict',
];
const rawTypes = [
  'syntax.clause', 'syntax.nominal', 'syntax.relation', 'syntax.coordination',
  'turn.input', 'turn.passage', 'turn.lexical_span', 'nlu.source_envelope',
  'sem.directive_relation_policy', 'graph.value_class',
];
const policy = read('preferences/defaults/directive-relation.sop');

const validator = new SchemaValidator([
  fileURLToPath(new URL('../../../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url)),
  ...['execution/stage', 'execution/rule', 'execution/tools', 'syntax/source-envelope',
    'syntax/lexical-span', 'semantic/supplied-directive', 'semantic/directive-relation']
    .map(file => fileURLToPath(new URL('schema/' + file + '.sop', root))),
]);

function makeStage(name, planning) {
  const original = parseWireStages(read('stages/program.sop')).get(name);
  const paths = [
    'syntax-to-semantics/supplied-directive.sop',
    planning ? 'syntax-to-plan/supplied-directive.sop' : 'syntax-to-semantics/publish-supplied-directive.sop',
    'syntax-to-semantics/directive-relation.sop',
    planning ? 'syntax-to-plan/directive-relation.sop' : 'syntax-to-semantics/publish-directive-relation.sop',
  ];
  const rules = parseGraphRules(paths.map(path => read('stages/' + path)).join('\n'));
  const stage = {
    ...original,
    ruleWorlds: paths,
    inputTypes: new Set([...rawTypes, ...(planning ? ['sem.supplied_directive', 'sem.directive_relation'] : [])]),
    outputTypes: new Set(planning ? ['ground.directive_relation'] : ['sem.supplied_directive', 'sem.directive_relation']),
    internalTypes: new Set([...internal, ...(planning ? ['ground.supplied_directive_candidate', 'ground.supplied_directive'] : [])]),
    diagnosticTypes: new Set(),
    consumeTypes: new Set(planning ? [] : ['sem.supplied_directive_shape']),
  };
  preflightGraphRules(rules, stage, { schemaValidator: validator });
  const registry = new Map([[stage.entry, graphRulePrimitive(rules, { maxFirings: 128 })]]);
  const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
  return input => {
    const validation = validator.validate(input, { strictUnknownTypes: true });
    assert.deepEqual(validation.violations, []);
    const execution = executeWireStage(input, stage, registry, { schemas, maxWaves: 4, maxFirings: 128 });
    assert.equal(execution.status, 'quiescent');
    return execution;
  };
}

const publish = makeStage('syntax_to_semantics', false);
const verify = makeStage('syntax_to_plan', true);
const nominal = '@source syntax.nominal dependent="this" head="report"';
const quantity = '@points syntax.nominal dependent="two" head="points"';
const wording = '@wording syntax.nominal dependent="the" dependent="unchanged" head="wording"';
const directive = '@directive syntax.clause form=imperative verb="Reformat" complement=$source';
const withGroup = '@edge syntax.relation from=$directive to=$group marker="with"';
const header = 'Reformat this report with two points and the wording unchanged';
const group = '@group syntax.coordination conjunct=$points conjunct=$wording conjunction="and"';
const coordinated = [directive, nominal, withGroup, quantity, wording, group];

function fixture(header, syntax, relationPolicy = policy) {
  const body = 'Points and wording appear again with the labels.';
  const text = header + ': ' + body;
  const grammar = syntax.join('\n');
  return [
    ...parseSop([
      '@turn turn.input text=' + JSON.stringify(text),
      '@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=' + header.length
        + ' start=' + (header.length + 2) + ' end=' + text.length + ' text=' + JSON.stringify(body),
      '@nlu.envelope.reshape nlu.source_envelope purpose=reshape verb="reformat"'
        + ' directive_role=affirmative_operation separator=":" max_header=256',
      grammar,
      relationPolicy,
    ].join('\n')),
    ...lexicalSpans('turn', header, grammar),
  ];
}

const relationPorts = execution => execution.outputs.filter(wire => wire.type === 'sem.directive_relation');
const set = (wire, key, tokens) => ({ ...wire, attrs: { ...wire.attrs, [key]: tokens } });

test('direct and projected relations retain their original owner, edge and aligned endpoint', () => {
  const direct = fixture('Reformat this report with two points',
    [directive, nominal, withGroup.replace('to=$group', 'to=$points').replace('from=$directive', 'from=$source'), quantity]);
  const directResult = publish(direct);
  const [port] = relationPorts(directResult);
  assert.equal(relationPorts(directResult).length, 1);
  assert.equal(attrFirst(port, 'from'), 'source');
  assert.equal(attrFirst(port, 'to'), 'points');
  assert.equal(attrFirst(port, 'edge'), 'edge');
  assert.equal(attrFirst(port, 'group'), undefined);
  assert.deepEqual(attrValues(port, 'member'), []);
  assert.equal(verify([...direct, ...directResult.outputs]).outputs.length, 1);

  const input = fixture(header, coordinated);
  const result = publish(input);
  const ports = relationPorts(result);
  assert.equal(ports.length, 2);
  assert.deepEqual(new Set(ports.map(wire => attrFirst(wire, 'to'))), new Set(['points', 'wording']));
  for (const relation of ports) {
    assert.equal(attrFirst(relation, 'turn'), 'turn');
    assert.equal(attrFirst(relation, 'passage'), 'passage');
    assert.equal(attrFirst(relation, 'from'), 'directive');
    assert.equal(attrFirst(relation, 'edge'), 'edge');
    assert.equal(attrFirst(relation, 'group'), 'group');
    assert.deepEqual(attrValues(relation, 'member'), ['points', 'wording']);
    const lexical = key => input.find(wire => wire.id === attrFirst(relation, key));
    assert.equal(attrFirst(lexical('marker_span'), 'source'), 'edge');
    assert.equal(attrFirst(lexical('conjunction_span'), 'source'), 'group');
    assert.equal(attrFirst(lexical('target_span'), 'source'), attrFirst(relation, 'to'));
  }
  assert.equal(verify([...input, ...result.outputs]).outputs.length, 2);
  const local = result.outputs.find(wire => wire.type === 'sem.supplied_directive');
  assert.deepEqual(attrValues(local, 'pending_coordination'), ['group']);
  const syntax = input.filter(wire => wire.type.startsWith('syntax.'));
  assert.equal(formatSop(result.wires.filter(wire => wire.type.startsWith('syntax.'))), formatSop(syntax));
});

test('projection rejects wrong owners, unresolved edges, nonconjunctive markers and malformed groups', () => {
  const input = fixture(header, coordinated);
  const replace = (id, update) => input.map(wire => wire.id === id ? update(wire) : wire);
  for (const changed of [
    replace('edge', wire => set(wire, 'from', ['$wording'])),
    replace('edge', wire => set(wire, 'attachment', ['ambiguous'])),
    replace('edge', wire => set(wire, 'negation', ['"not"'])),
    replace('group', wire => set(wire, 'conjunct', ['$points', '$points', '$wording'])),
    replace('group', wire => set(wire, 'conjunct', ['$wording', '$points'])),
    fixture(header.replace(' and ', ' or '), coordinated.map(line => line === group ? line.replace('"and"', '"or"') : line)),
    fixture(header, coordinated, '@direct-only sem.directive_relation_policy marker="with"'),
  ]) assert.equal(relationPorts(publish(changed)).length, 0);
});

test('planner reconstructs every port and refuses mismatched or duplicated public tuples', () => {
  const input = fixture(header, coordinated);
  const published = publish(input).outputs;
  const relation = published.find(wire => wire.type === 'sem.directive_relation' && attrFirst(wire, 'to') === 'points');
  const base = published.filter(wire => wire.type === 'sem.supplied_directive');
  for (const forged of [
    set(relation, 'from', ['$source']),
    set(relation, 'to', ['$wording']),
    set(relation, 'member', ['$wording', '$points']),
    set(relation, 'member', ['$points', '$wording', '$points']),
    set(relation, 'marker_span', ['$' + attrFirst(relation, 'target_span')]),
    set(relation, 'conjunction_span', ['$' + attrFirst(relation, 'marker_span')]),
  ]) assert.equal(verify([...input, ...base, forged]).outputs.length, 0);
  assert.equal(verify([...input, ...base, relation, { ...relation, id: 'duplicate' }]).outputs.length, 0);
});

test('projection respects declared direct-only markers and every pair in bounded ordered groups', () => {
  for (const marker of ['of', 'in']) {
    const direct = fixture('Reformat this report ' + marker + ' two points',
      [directive, nominal, withGroup.replace('to=$group', 'to=$points').replace('"with"', '"' + marker + '"'), quantity]);
    const [port] = relationPorts(publish(direct));
    assert.equal(attrFirst(port, 'policy'), 'directive.relation.' + marker);
    const grouped = fixture(header.replace(' with ', ' ' + marker + ' '),
      coordinated.map(line => line === withGroup ? line.replace('"with"', '"' + marker + '"') : line));
    assert.equal(relationPorts(publish(grouped)).length, 0);
  }

  const words = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta', 'iota'];
  const orderedGroup = size => {
    const names = words.slice(0, size);
    return fixture('Reformat this report with ' + names.slice(0, -1).join(', ') + ' and ' + names.at(-1), [
      directive, nominal, withGroup,
      ...names.map(name => '@' + name + ' syntax.nominal head=' + JSON.stringify(name)),
      '@group syntax.coordination' + names.map(name => ' conjunct=$' + name).join('') + ' conjunction="and"',
    ]);
  };
  const valid = orderedGroup(8);
  const projected = relationPorts(publish(valid));
  assert.equal(projected.length, 8);
  assert.deepEqual(attrValues(projected[0], 'member'), words.slice(0, 8));
  assert.equal(relationPorts(publish(orderedGroup(9))).length, 0);

  const disordered = ['$alpha', '$gamma', '$beta', '$delta', '$epsilon', '$zeta', '$eta', '$theta'];
  const swapped = valid.map(wire => wire.id === 'group' ? set(wire, 'conjunct', disordered) : wire);
  assert.equal(relationPorts(publish(swapped)).length, 0);
});

test('marker, connective and endpoint receipts must be unique and stay inside the directive', () => {
  const input = fixture(header, coordinated);
  const span = (owner, field) => input.find(wire => wire.type === 'turn.lexical_span'
    && attrFirst(wire, 'source') === owner && attrFirst(wire, 'field') === field);
  const sourceText = attrFirst(input.find(wire => wire.type === 'turn.input'), 'text');
  for (const [owner, field, repeated] of [
    ['edge', 'marker', 'with'], ['group', 'conjunction', 'and'], ['wording', 'head', 'wording'],
  ]) {
    const witness = span(owner, field);
    const start = sourceText.lastIndexOf(repeated);
    assert.ok(start > header.length);
    const outside = set(set(witness, 'start', [String(start)]), 'end', [String(start + repeated.length)]);
    assert.equal(relationPorts(publish(input.map(wire => wire === witness ? outside : wire))).length, 0);
    assert.equal(relationPorts(publish([...input, { ...witness, id: 'duplicate' }])).length, 0);
  }
});

const exactBulletHeader = 'Give me a bullet list from this report with two points and ';
const exactBulletBody = 'The lamps dimmed. The gate closed.';
const exactBulletSyntax = [
  '@clause syntax.clause form=imperative verb="Give" complement=$me complement=$artifact',
  '@me syntax.nominal head="me"',
  '@artifact syntax.nominal dependent="a" dependent="bullet" head="list"',
  '@from syntax.relation from=$artifact to=$source marker="from"',
  '@source syntax.nominal dependent="this" head="report"',
  '@amount syntax.nominal head="points" dependent="two"',
  '@with syntax.relation from=$artifact to=$group marker="with"',
  '@preserve syntax.nominal head="changes" dependent="no" dependent="wording"',
  '@group syntax.coordination conjunct=$amount conjunct=$preserve conjunction="and"',
];

test('the production pipeline recomputes projected roles and produces exact wording and count', async (t) => {
  const text = exactBulletHeader + 'no wording changes: ' + exactBulletBody;
  const app = await createSynthesizer({
    storage: 'memory',
    nluReader: {
      async parse() {
        return { status: 'ok', sop: exactBulletSyntax.join('\n'), admission: sourceEnvelope(text) };
      },
      async close() {},
    },
  });
  t.after(() => app.close());
  const result = await app.createSession().turn(text, { captureStages: true });
  assert.equal(result.reply, '- The lamps dimmed.\n- The gate closed.');
  const semantics = result.stages.find(stage => stage.name === 'syntax_to_semantics');
  assert.equal(parseSop(semantics.output).filter(wire => wire.type === 'sem.directive_relation').length, 2);
  const planning = result.stages.find(stage => stage.name === 'syntax_to_plan');
  const [goal] = parseSop(planning.output).filter(wire => wire.type === 'plan.reshape_goal');
  assert.equal(attrFirst(goal, 'count'), '2');
});

test('covering every endpoint separately cannot discharge a coordination without every projected role', () => {
  const header = exactBulletHeader + 'with no wording changes';
  const text = header + ': ' + exactBulletBody;
  const admission = sourceEnvelope(text);
  assert.ok(admission);
  const grammar = [...exactBulletSyntax, '@separate syntax.relation from=$artifact to=$preserve marker="with"'].join('\n');
  const input = [
    ...parseSop([
      '@turn turn.input text=' + JSON.stringify(text),
      '@passage turn.passage turn=$turn boundary=' + JSON.stringify(admission.boundary)
        + ' directive_end=' + admission.directiveEnd + ' start=' + admission.passageStart
        + ' end=' + admission.passageEnd + ' text=' + JSON.stringify(exactBulletBody),
      grammar,
    ].join('\n')),
    ...lexicalSpans('turn', header, grammar),
  ];
  const run = (name, wires) => {
    const { validator, program: [{ stage, registry, defaults, limits }] } = compileWireProgram(null, name);
    const schemas = new Map([[stage.inputSchema, validator], [stage.outputSchema, validator]]);
    const execution = executeWireStage(mergeWireDefaults(wires, defaults), stage, registry, { schemas, ...limits });
    assert.equal(execution.status, 'quiescent');
    return execution;
  };
  const sem = run('syntax_to_semantics', input);
  const omit = sem.outputs.find(wire => wire.type === 'sem.directive_relation' && attrFirst(wire, 'group') === 'group'
    && attrFirst(wire, 'to') === 'preserve');
  assert.ok(omit);
  const result = run('syntax_to_plan', sem.wires.filter(wire => wire.id !== omit.id));
  const coverage = result.wires.find(wire => wire.type === 'sem.request_coverage');
  assert.ok(attrValues(coverage, 'used').includes('amount'));
  assert.ok(attrValues(coverage, 'used').includes('preserve'));
  assert.ok(attrValues(coverage, 'used').includes('with'));
  assert.ok(attrValues(coverage, 'used').includes('separate'));
  assert.deepEqual(result.wires.filter(wire => wire.type === 'sem.request_residual')
    .map(wire => attrFirst(wire, 'node')), ['group']);
  assert.equal(result.outputs.length, 0);
});
