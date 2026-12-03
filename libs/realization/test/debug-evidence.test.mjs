import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDebug } from '../../../demo-chat/debug.mjs';
import { Circuit } from '../../kernel/src/circuit.mjs';
import { parseWireStages, executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { graphRulePrimitive, parseGraphRules } from '../../kernel/src/graph-rules.mjs';
import { formatSop, parseSop } from '../../kernel/src/sop.mjs';

test('compact stage trace follows semantic references and prints shared witnesses once', () => {
  const output = '@goal plan.goal definition=$question';
  const circuit = Circuit.fromSop([
    output, '@question sem.definition_question phrase=$subject verb_span=$verb',
    '@subject sem.nominal_phrase span=$verb policy=$policy',
    '@policy sem.nominal_phrase_policy gap=" " marker="of"',
    '@verb turn.lexical_span text="mean"', '@other turn.lexical_span text="unrelated"',
  ].join('\n'));
  const debug = formatDebug({ text: 'What does it mean?', syntax: '', circuit,
    meta: { reader: 'fixture', nluStatus: 'ok', candidates: 1 },
    stages: [{ name: 'syntax_to_plan', outputCount: 1, output, status: 'quiescent', waves: [] }],
  });
  assert.match(debug, /Semantic evidence referenced by this output/u);
  for (const id of ['question', 'subject', 'verb', 'policy']) {
    assert.equal(debug.split('\n@' + id + ' ').length - 1, 1);
  }
  assert.doesNotMatch(debug, /@other /u);
});

test('declared internal diagnostics explain a failed stage without producing a plan', () => {
  const declaration = '@stage wire.stage name=syntax_to_plan root=true entry=exec.graph '
    + 'interface=graph_rewrite rule_world=fixture.sop input_schema=syntax output_schema=plan '
    + 'input_type=syntax.nominal internal_type=sem.fixture_residual diagnostic_type=sem.fixture_residual output_type=plan.fixture';
  const stage = parseWireStages(declaration).get('syntax_to_plan');
  const registry = new Map([['exec.graph', graphRulePrimitive(parseGraphRules(
    '@residual graph.rule when="syntax.nominal id=?node" emit="sem.fixture_residual ref.node=?node"',
  ))]]);
  const execution = executeWireStage(parseSop('@unknown syntax.nominal head="unexplained"'), stage, registry);
  assert.equal(execution.status, 'quiescent');
  assert.equal(execution.outputs.length, 0);
  assert.equal(execution.diagnosticWires.length, 1);
  const turn = { text: 'unexplained', syntax: '', circuit: new Circuit(execution.wires),
    meta: { reader: 'fixture', nluStatus: 'ok', candidates: 1 },
    stages: [{ name: stage.name, status: execution.status, outputCount: 0, output: '', waves: execution.waves,
      diagnostics: formatSop(execution.diagnosticWires) }],
  };
  for (const full of [false, true]) {
    const debug = formatDebug(turn, { full });
    assert.match(debug, /0 output wire\(s\)/u);
    assert.match(debug, /Internal stage evidence/u);
    assert.match(debug, /sem.fixture_residual/u);
    if (!full) assert.match(debug, /@unknown syntax.nominal/u);
  }
  assert.throws(() => parseWireStages(declaration.replace('internal_type=sem.fixture_residual ', '')), /Invalid wire stage/u);
  assert.throws(() => parseWireStages(declaration + ' output_type=sem.fixture_residual'), /Invalid wire stage/u);
});
