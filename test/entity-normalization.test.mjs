import test from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../src/core/circuit.mjs';
import { attrFirst } from '../src/core/sop.mjs';
import { KnowledgeCatalog } from '../src/knowledge/catalog.mjs';
import { opLexBind } from '../src/rewriters/assimilate.mjs';

/**
 * Entity normalization: the name the NLU hands over is the surface form of the clause, so it can
 * carry punctuation ("traian?") and it can be a spelling or cross-lingual variant of a catalog
 * name ("Traian" / "România" / a typo). Both must be resolved before the turn abstains, otherwise
 * a perfectly answerable question is answered with "I don't have any verified knowledge".
 * The owner's transcript line is "who was Traian?" — the knowledge holds no Trajan, so that turn
 * ends in a clean abstention, but the entity it abstains about has to be the clean name.
 */

function nominal(circuit, { head, dependent = [] }) {
  return circuit.addWire(circuit.makeWire(circuit.nextId('sn'), 'syntax.nominal', {
    head,
    dependent: dependent.length ? dependent : undefined,
  }, { head: 'atom', dependent: 'atom' }));
}

function bind(catalog, head, text) {
  const circuit = new Circuit();
  nominal(circuit, { head });
  opLexBind({
    circuit,
    ctx: { catalog, session: { focus: [], memory: { likes: [] } }, text },
    wave: 1,
  });
  const ent = circuit.byType('turn.entity')[0];
  return {
    name: attrFirst(ent, 'name', ''),
    surface: attrFirst(ent, 'surface', ''),
    known: attrFirst(ent, 'known', ''),
    properUnknown: attrFirst(ent, 'proper_unknown', ''),
  };
}

test('terminal punctuation is not part of an entity name', () => {
  const catalog = new KnowledgeCatalog({ storage: 'memory' });
  try {
    const punctuated = bind(catalog, 'traian?', 'who was Traian?');
    assert.equal(punctuated.name.includes('?'), false, `the name keeps no punctuation: ${punctuated.name}`);
    assert.equal(punctuated.name, 'traian');

    // A known name with punctuation resolves to the catalog entity, not to an unknown "mars?".
    const mars = bind(catalog, 'mars?', 'who was mars?');
    assert.equal(mars.name, 'Mars');
    assert.equal(mars.known, 'true');
  } finally {
    catalog.close();
  }
});

test('a spelling or cross-lingual variant resolves to the catalog name before abstaining', () => {
  const catalog = new KnowledgeCatalog({ storage: 'memory' });
  try {
    // Typo: "venuss" is not a catalog key, but it is one edit away from Venus.
    const typo = bind(catalog, 'venuss', 'tell me about venuss');
    assert.equal(typo.name, 'Venus');
    assert.equal(typo.known, 'true', 'the variant resolves to a known entity');

    // Cross-lingual alias carried as data (k.geo aliases): "Roma" is Rome.
    const alias = bind(catalog, 'roma', 'tell me about roma');
    assert.equal(alias.name, 'Rome');
    assert.equal(alias.known, 'true');

    // No variant exists: the turn abstains cleanly instead of inventing an entity.
    const traian = bind(catalog, 'traian', 'who was traian?');
    assert.equal(traian.known, 'false');
    assert.equal(traian.properUnknown, 'true', 'a proper name nobody holds is declared unknown, not guessed');
  } finally {
    catalog.close();
  }
});
