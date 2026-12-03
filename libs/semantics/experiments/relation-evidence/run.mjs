import { fileURLToPath } from 'node:url';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { attrFirst, formatSop } from '../../../kernel/src/sop.mjs';
import { analyzeRelationEvidence } from '../../src/relation-evidence/index.mjs';
import { loadCase } from './probe.mjs';

export const entity = tail => 'http://www.wikidata.org/entity/' + tail;
const lisbon = entity('Q597');
const stockholm = entity('Q1754');
export const panels = [
  { id: 'crane-capital', expected: 'assumed', selected: 'Portugal' },
  { id: 'crane-currency', expected: 'assumed', selected: 'Portugal' },
  { id: 'crane-language', expected: 'assumed', selected: 'Portugal' },
  { id: 'crane-motto', expected: 'no_positive_support' },
  { id: 'possessive-capital', expected: 'tie' },
  { id: 'possessive-capital', label: 'forbid Lisbon', constraint: { forbid: lisbon }, expected: 'assumed', selected: 'Sweden' },
  { id: 'possessive-capital', label: 'forbid Stockholm', constraint: { forbid: stockholm }, expected: 'assumed', selected: 'Portugal' },
  { id: 'possessive-currency', label: 'require Swedish krona', constraint: { require: entity('Q122922') },
    expected: 'assumed', selected: 'Sweden' },
  { id: 'possessive-capital', label: 'require and forbid Lisbon', constraint: { require: lisbon, forbid: lisbon },
    expected: 'conflicting_constraint' },
  { id: 'possessive-spain', expected: 'ambiguous_label' },
  { id: 'crane-capital', label: 'absent store', withoutStore: true, expected: 'unavailable' },
  { id: 'crate-lid', expected: 'unlicensed_role' },
];
export const openBrowser = () => openKnowledgeStore({ path: new URL('../../../../knowledge/data/browser.sqlite', import.meta.url) });

export function run(panel, store) {
  return analyzeRelationEvidence(loadCase(panel.id, panel.constraint), panel.withoutStore ? undefined : store);
}

export function summary(graph) {
  const label = ref => ref ? attrFirst(graph.get(ref), 'entity') : undefined;
  const [salience] = graph.byType('sem.reference_decision');
  const results = graph.byType('relation.result');
  const excluded = new Set(graph.byType('relation.excluded').map(wire => attrFirst(wire, 'candidate')));
  const candidates = graph.byType('sem.reference_candidate');
  return {
    baseline: { status: attrFirst(salience, 'status'), selected: label(attrFirst(salience, 'selected')) },
    status: [...new Set(results.map(wire => attrFirst(wire, 'status')))],
    selected: label(attrFirst(results.find(wire => attrFirst(wire, 'status') === 'assumed'), 'selected')),
    considered: candidates.length,
    lookups: graph.byType('relation.lookup').length,
    materialized: graph.byType('kb.edge').length,
    removed: excluded.size,
    excluded: [...excluded].map(label),
    remaining: candidates.filter(candidate => !excluded.has(candidate.id)).map(candidate => label(candidate.id)),
    open: graph.byType('relation.open').map(wire => label(attrFirst(wire, 'candidate'))),
    sources: graph.byType('kb.edge').map(wire => attrFirst(wire, 'source_id')),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const store = openBrowser();
  try {
    const rows = panels.map(panel => {
      const graph = run(panel, store);
      if (process.argv.includes('--sop')) {
        console.log('# ' + [panel.id, panel.label].filter(Boolean).join(' '));
        console.log(formatSop(graph.wires));
      }
      return { case: panel.id, intervention: panel.label, ...summary(graph) };
    });
    if (!process.argv.includes('--sop')) console.log(JSON.stringify(rows, null, 2));
  } finally { store.close(); }
}
