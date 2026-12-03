import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { attrFirst, attrValues, formatSop, parseSop } from '../../kernel/src/sop.mjs';
import { executeWireStage } from '../../kernel/src/wire-stages.mjs';
import { openKnowledgeStore } from '../../knowledge/src/store.mjs';
import { compileWireProgram } from '../../../src/runtime/program.mjs';
import { buildBrowser } from '../../../tools/knowledge/build-browser.mjs';

const predicate = 'urn:property:criterion';
const edges = parseSop(`
@fixture.entry kb.edge subject="urn:entity:entry" predicate="${predicate}" object="urn:value:one" source=fixture source_id="fixture:entry"
@fixture.other_predicate kb.edge subject="urn:entity:entry" predicate="urn:property:other" object="urn:value:two" source=fixture source_id="fixture:other_predicate"
@fixture.incoming kb.edge subject="urn:entity:other" predicate="${predicate}" object="urn:entity:entry" source=fixture source_id="fixture:incoming"
@fixture.conflict_one kb.edge subject="urn:entity:conflict" predicate="${predicate}" object="urn:value:one" source=fixture source_id="fixture:conflict_one"
@fixture.conflict_two kb.edge subject="urn:entity:conflict" predicate="${predicate}" object="urn:value:two" source=fixture source_id="fixture:conflict_two"
@fixture.repeat_one kb.edge subject="urn:entity:repeat" predicate="${predicate}" object="urn:value:one" source=fixture source_id="fixture:repeat_one"
@fixture.repeat_two kb.edge subject="urn:entity:repeat" predicate="${predicate}" object="urn:value:one" source=fixture source_id="fixture:repeat_two"
`);
const aliases = [
  ['urn:entity:entry', 'Entry'], ['urn:foreign:entry', 'Entry'],
  ['urn:entity:entry', 'Collision'], ['urn:entity:other', 'Collision'],
  ['urn:entity:conflict', 'Conflict'], ['urn:entity:repeat', 'Repeat'],
  ['urn:entity:empty', 'Empty'], ['urn:value:one', 'Same rendering', true], ['urn:value:one', 'Alias'],
  ['urn:value:two', 'Same rendering'], ['urn:value:two', 'Another alias'],
];

function run(store, label, { namespace = 'urn:entity:', limit = 3, count = 1, property = predicate } = {}) {
  const { validator, program: [compiled] } = compileWireProgram(store, 'tool_execution');
  const input = parseSop(`
@clause syntax.clause form=interrogative verb="is"
@goal plan.goal source=$clause relation=criterion label="${label}"
@method plan.method operation=graph_lookup limit=${limit} relation=criterion
@step plan.step goal=$goal method=$method operation=graph_lookup label="${label}" relation=criterion limit=${limit} predicate="${property}"${namespace ? ` subject_namespace="${namespace}"` : ''}
${Array.from({ length: count }, (_, i) => `@call.${i} tool.graph_lookup input=$step`).join('\n')}
`);
  const schemas = new Map([[compiled.stage.inputSchema, validator], [compiled.stage.outputSchema, validator]]);
  const execution = executeWireStage(input, compiled.stage, compiled.registry, { schemas, ...compiled.limits });
  assert.equal(execution.status, 'quiescent');
  return {
    results: execution.outputs.filter(wire => wire.type === 'tool.result'),
    evidence: execution.outputs.filter(wire => wire.type === 'kb.edge'),
  };
}

test('graph lookup uses exact normalized, namespaced subjects and bounded outgoing predicates', t => {
  const store = openKnowledgeStore({ storage: 'memory', edges, aliases });
  t.after(() => store.close());
  const found = run(store, '  eNtRy  ', { count: 2 });
  assert.deepEqual(found.evidence, [edges[0]]);
  for (const result of found.results) {
    assert.equal(attrFirst(result, 'status'), 'found');
    assert.equal(attrFirst(result, 'value'), 'Same rendering');
    assert.equal(attrFirst(result, 'term'), 'urn:value:one');
    assert.deepEqual(attrValues(result, 'evidence'), ['fixture.entry']);
  }
  assert.equal(found.results.length, 2);

  for (const [label, options] of [['Collision', {}], ['Entry', { namespace: '' }]]) {
    const { results: [result], evidence } = run(store, label, options);
    assert.equal(attrFirst(result, 'status'), 'ambiguous');
    assert.equal(attrFirst(result, 'term'), undefined);
    assert.equal(attrFirst(result, 'value'), undefined);
    assert.deepEqual(evidence, []);
  }

  for (const [label, options] of [['unknown', {}], ['Empty', {}], ['Entry', { property: 'urn:property:absent' }]]) {
    const { results: [result], evidence } = run(store, label, options);
    assert.equal(attrFirst(result, 'status'), 'missing');
    assert.equal(attrFirst(result, 'term'), undefined);
    assert.deepEqual(evidence, []);
  }
  const { results: [result] } = run(null, 'Entry');
  assert.equal(attrFirst(result, 'status'), 'unavailable');
});

test('graph object identity determines ambiguity and overflow cannot establish uniqueness', t => {
  const store = openKnowledgeStore({ storage: 'memory', edges, aliases });
  t.after(() => store.close());
  for (const [label, options, ids] of [
    ['Conflict', {}, ['fixture.conflict_one', 'fixture.conflict_two']],
    ['Repeat', { limit: 1 }, ['fixture.repeat_one']],
  ]) {
    const { results: [result] } = run(store, label, options);
    assert.equal(attrFirst(result, 'status'), 'ambiguous');
    assert.equal(attrFirst(result, 'term'), undefined);
    assert.deepEqual(attrValues(result, 'evidence'), ids);
  }

  const { results: [result] } = run(store, 'Repeat', { limit: 2 });
  assert.equal(attrFirst(result, 'status'), 'found');
  assert.equal(attrFirst(result, 'term'), 'urn:value:one');
  assert.deepEqual(attrValues(result, 'evidence'), ['fixture.repeat_one', 'fixture.repeat_two']);
});

test('graph lookup uses the IRI as a display value when legacy aliases have no unique name', t => {
  const store = openKnowledgeStore({ storage: 'memory', edges, aliases });
  t.after(() => store.close());
  const { results: [result] } = run(store, 'Entry', { property: 'urn:property:other' });
  assert.equal(attrFirst(result, 'status'), 'found');
  assert.equal(attrFirst(result, 'value'), 'urn:value:two');
});

test('the portable native lookup preserves evidence and reads preferred labels when present', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'graph-lookup-action-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'browser.sqlite');
  const articles = join(dir, 'articles.gz');
  const source = 'w3c_rdf';
  const fixtureEdge = formatSop([edges[0]]).replace('@fixture.entry', '@w3c_rdf.entry').replace('source=fixture', 'source=w3c_rdf');
  writeFileSync(articles, gzipSync('@simplewiki.fixture kb.record label="Entry" relation=description value="Fixture" source=simplewiki source_id="fixture:wiki"'));
  writeFileSync(join(dir, source + '.sop.gz'), gzipSync(fixtureEdge));
  writeFileSync(join(dir, source + '.labels.sop.gz'), gzipSync([
    '@label.entry kb.label term="urn:entity:entry" text="Entry" source=w3c_rdf source_id="urn:entity:entry"',
    '@label.one kb.label term="urn:value:one" text="Preferred name" source=w3c_rdf source_id="urn:value:one" preferred=true',
    '@label.alias kb.label term="urn:value:one" text="Alias" source=w3c_rdf source_id="urn:value:one"',
  ].join('\n')));
  await buildBrowser({ path, inputs: dir, articles, sources: [source] });

  function assertLookup(value) {
    const store = openKnowledgeStore({ path });
    try {
      const { results: [result], evidence } = run(store, 'Entry');
      assert.equal(attrFirst(result, 'term'), 'urn:value:one');
      assert.equal(attrFirst(result, 'value'), value);
      assert.deepEqual(evidence, parseSop(fixtureEdge));
    } finally {
      store.close();
    }
  }
  assertLookup('Preferred name');

  const db = new DatabaseSync(path);
  try {
    db.exec('DROP TABLE preferred_label');
  } finally {
    db.close();
  }
  assertLookup('urn:value:one');
});
