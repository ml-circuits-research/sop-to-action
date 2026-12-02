import test from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../src/core/circuit.mjs';
import { attrFirst } from '../src/core/sop.mjs';
import { KnowledgeCatalog } from '../src/knowledge/catalog.mjs';
import { extractYearSpans, lifespanYears, plainYearNumbers } from '../src/knowledge/year-spans.mjs';
import { opQuerySolve } from '../src/rewriters/solvers.mjs';

/**
 * Era/year extraction from an entity's own prose, and the death/birth-year answer built from it.
 * The catalog keeps no date slot for most historical entities, but their gloss often states the
 * lifespan (`Nero ... (37-68)`), so a year question is answered from the sentence the knowledge
 * already records. The Nero gloss is the owner's transcript failure: "when he died?" was refused
 * as "don't record the exact year or era of Nero" while the dates sat in the gloss.
 */

// Nero's gloss as the knowledge world records it (k.words/shards/ne). It carries an unrelated
// "in 64" date inside an earlier parenthetical, which must not be mistaken for the lifespan.
const NERO_GLOSS = 'Roman Emperor notorious for his monstrous vice and fantastic luxury (was said to have '
  + 'started a fire that destroyed much of Rome in 64) but the Roman Empire remained prosperous during '
  + 'his rule (37-68)';

test('a gloss lifespan is read from its parenthetical as born/died years', () => {
  const life = lifespanYears(NERO_GLOSS);
  assert.ok(life, 'the gloss states a lifespan');
  assert.equal(life.born.chron, 37);
  assert.equal(life.died.chron, 68);
  assert.equal(life.died.label, '68 AD');

  // BCE spans keep a negative chronological number, so an ordering comparison stays correct.
  const bc = lifespanYears('Roman general (c. 287 - c. 212 BC)');
  assert.equal(bc.born.chron, -287);
  assert.equal(bc.died.chron, -212);
  assert.equal(bc.died.label, '212 BCE');

  // No year at all: no lifespan, so the caller abstains instead of inventing one.
  assert.equal(lifespanYears('the male ruler of an empire'), null);
});

test('the extractor keeps inline span spans out of the way and reads plain numbers for ordering', () => {
  const spans = extractYearSpans('reigned from 54 to 68');
  assert.deepEqual(spans, [], 'unmarked numbers outside a parenthetical are not dates');
  assert.deepEqual(plainYearNumbers('before the year 100'), [100]);
});

function neroCircuit({ relation = null } = {}) {
  const circuit = new Circuit();
  circuit.addWire(circuit.makeWire(circuit.nextId('tq'), 'turn.question', {
    kind: 'ask_prop',
    attr: 'death_year',
  }, { kind: 'atom', attr: 'atom' }));
  circuit.addWire(circuit.makeWire(circuit.nextId('te'), 'turn.entity', {
    name: 'Nero',
    known: 'true',
  }, { name: 'atom', known: 'atom' }));
  if (relation) {
    circuit.addWire(circuit.makeWire(circuit.nextId('lc'), 'lex.cue', {
      kind: 'relation', value: relation, token: relation, means: relation,
    }, { kind: 'atom', value: 'atom', token: 'string', means: 'atom' }));
  }
  return circuit;
}

test('query.solve answers "when he died?" for Nero from the gloss, and the ordering ask gets a verdict', async () => {
  const catalog = new KnowledgeCatalog({ storage: 'memory' });
  try {
    const circuit = neroCircuit();
    opQuerySolve({ circuit, ctx: { catalog, text: 'when he died?' }, wave: 1 });
    const finding = circuit.activeByType('solve.finding').find((f) => attrFirst(f, 'attr') === 'died');
    assert.ok(finding, 'a died-year finding is emitted');
    assert.equal(attrFirst(finding, 'val'), '68 AD');
    assert.match(attrFirst(finding, 'text'), /Nero died in 68 AD/);
    assert.equal(attrFirst(finding, 'source_shard'), 'k.words/shards/ne', 'grounded in the gloss shard');

    // "Did Nero die before the year 100?" compares the stated year against the asked one.
    const ordered = neroCircuit({ relation: 'before' });
    opQuerySolve({ circuit: ordered, ctx: { catalog, text: 'Did Nero die before the year 100?' }, wave: 1 });
    const answer = ordered.activeByType('solve.finding').find((f) => attrFirst(f, 'attr') === 'died');
    assert.equal(attrFirst(answer, 'verdict'), 'yes');

    // The reverse relation flips the verdict.
    const after = neroCircuit({ relation: 'after' });
    opQuerySolve({ circuit: after, ctx: { catalog, text: 'Did Nero die after the year 100?' }, wave: 1 });
    const flipped = after.activeByType('solve.finding').find((f) => attrFirst(f, 'attr') === 'died');
    assert.equal(attrFirst(flipped, 'verdict'), 'no');
  } finally {
    catalog.close();
  }
});
