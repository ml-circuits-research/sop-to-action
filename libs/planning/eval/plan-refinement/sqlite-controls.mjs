import assert from 'node:assert/strict';
import { createReadStream, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { attrFirst as field, parseSop } from '../../../kernel/src/sop.mjs';
import { openKnowledgeStore } from '../../../knowledge/src/index.mjs';
import { projectNativeRelationEvidence } from '../../../semantics/src/native-relation-evidence.mjs';
import { preserveSemanticGoals } from '../../src/index.mjs';

export const browser = new URL('../../../../knowledge/data/browser.sqlite', import.meta.url);
export const sqliteDigest = '1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84';

export const controls = [
  { name: 'read-capital', property: 'capital', label: 'Portuguese Republic', assessment: 'supported', edges: 1 },
  { name: 'read-currency', property: 'currency', label: 'Kingdom of Bhutan', assessment: 'supported', edges: 1 },
  { name: 'read-author', property: 'author', label: 'Pride and Prejudice', assessment: 'supported', edges: 1 },
  { name: 'read-multiple-values', property: 'official language', label: 'Papua New Guinea', assessment: 'supported', edges: 4 },
  { name: 'mixed-independent-goals', property: 'capital', label: 'Portuguese Republic', assessment: 'supported', edges: 1,
    extra: 'independent_action', pending: 1 },
  { name: 'dependent-scope-blocks-read', property: 'capital', label: 'Portuguese Republic', assessment: 'supported', edges: 1,
    extra: 'conditional', permitsRead: false, pendingReason: 'dependent_scope_open' },
  { name: 'reason-not-property-value', property: 'capital', label: 'Portuguese Republic', assessment: 'supported', edges: 1,
    question: 'reason', permitsRead: false, pendingReason: 'value_demand_missing' },
  { name: 'quantity-not-property-value', property: 'official language', label: 'Papua New Guinea', assessment: 'supported', edges: 4,
    question: 'quantity', permitsRead: false, pendingReason: 'value_demand_missing' },
  { name: 'polar-not-property-value', property: 'capital', label: 'Portuguese Republic', assessment: 'supported', edges: 1,
    question: 'polar', permitsRead: false, pendingReason: 'value_demand_missing' },
  { name: 'ambiguous-alias', property: 'capital', label: 'France', assessment: 'open', reason: 'ambiguous_label',
    pendingReason: 'relation_evidence_open', edges: 0 },
  { name: 'matched-owner-no-edge', property: 'capital', label: 'Pride and Prejudice', assessment: 'open', reason: 'no_edge',
    pendingReason: 'relation_evidence_open', edges: 0 },
  { name: 'lookup-control-edges-withheld', property: 'capital', label: 'Portuguese Republic', assessment: 'open',
    reason: 'no_edge', pendingReason: 'relation_evidence_open', edges: 0, withholdEdges: true },
  { name: 'tied-historical-owners', property: 'capital', label: 'it', assessment: 'tied', edges: 2,
    prior: ['Portuguese Republic', 'Costa Rica'], pendingReason: 'relation_owner_tied' },
  { name: 'unresolved-historical-owner', property: 'capital', label: 'it', assessment: 'open', edges: 0,
    pendingReason: 'relation_evidence_open' },
];
const specifications = new Map(controls.map(control => [control.name, control]));
const questionShapes = {
  reason: '@question syntax.clause form=interrogative verb="changed" modifier="Why" subject=$property',
  quantity: '@question syntax.clause form=interrogative verb="exist" modifier="How" modifier="many" subject=$property',
  polar: '@question syntax.clause form=interrogative auxiliary="Does" verb="exist" subject=$property',
  value: '@question syntax.clause form=interrogative verb="is" subject=$property complement=$question_word\n'
    + '@question_word syntax.nominal head="What"',
};
const additionalShapes = {
  independent_action: '@unrelated syntax.clause form=imperative verb="Record" complement=$artifact\n'
    + '@artifact syntax.nominal head="notes"',
  conditional: '@conditional syntax.clause form=declarative verb="close" subject=$trigger\n'
    + '@trigger syntax.nominal head="markets"\n'
    + '@if syntax.relation from=$question to=$conditional marker="if"',
};

export function specification(name) {
  const control = specifications.get(name);
  assert.ok(control, 'Unknown SQLite control');
  return control;
}

export async function openPinnedStore() {
  assert.ok(existsSync(browser), 'The pinned browser.sqlite is required to regenerate the controlled A3 inputs');
  const sha = createHash('sha256');
  for await (const bytes of createReadStream(browser)) sha.update(bytes);
  assert.equal(sha.digest('hex'), sqliteDigest, 'Installed SQLite control source has changed');
  return openKnowledgeStore({ path: browser });
}

/** Hand-authored native syntax shapes, with evidence produced from the installed SQLite release. */
export function controlledA3(control, store) {
  const position = control.prior ? 2 : 1;
  const native = parseSop(`
@context dialogue.current position=${position} speaker=user
${questionShapes[control.question ?? 'value']}
@property syntax.nominal dependent="the" head=${JSON.stringify(control.property)}
@owner syntax.nominal head=${JSON.stringify(control.label)}
@of syntax.relation from=$property to=$owner marker="of"
${additionalShapes[control.extra] ?? ''}
`);
  const knowledgeStore = control.withholdEdges ? {
    graphAvailable: true,
    resolve: (...args) => store.resolve(...args),
    neighbors: () => [],
  } : store;
  const priorFrames = control.prior ? [{
    id: 'control.prior', position: 1, speaker: 'user', syntax: parseSop(`
@mention syntax.clause form=imperative verb="compare" complement=$first complement=$second
@first syntax.nominal head=${JSON.stringify(control.prior[0])}
@second syntax.nominal head=${JSON.stringify(control.prior[1])}
`),
  }] : [];
  const interpreted = projectNativeRelationEvidence(native, { knowledgeStore, priorFrames });
  assert.equal(interpreted.relationAssessments.length, 1);
  assert.equal(field(interpreted.relationAssessments[0], 'status'), control.assessment);
  assert.equal(interpreted.circuit.byType('kb.edge').length, control.edges);
  assert.deepEqual(interpreted.informationDemands.map(wire => field(wire, 'kind')), control.question === 'polar'
    ? [] : [control.question ?? 'value'], 'Controlled demand kind differs from its native evidence');
  if (control.reason) assert.deepEqual(interpreted.relationReceipts.map(wire => field(wire, 'status')), [control.reason]);
  return preserveSemanticGoals(interpreted.circuit);
}
