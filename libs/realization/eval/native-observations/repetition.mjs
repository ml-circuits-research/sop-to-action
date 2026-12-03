import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { attrFirst as field, attrValues } from '../../../kernel/src/sop.mjs';
import { realizeNativeObservations } from '../../src/index.mjs';
import { fromA6, inventoryHash, readCases } from './fixtures.mjs';
import { names, renamed } from './inputs.mjs';
import { evidenceView, verifyRealization } from './oracle.mjs';

const { values } = parseArgs({ options: { packet: { type: 'string' } } });
const cases = readCases();
assert.equal(cases.length, 122);
assert.deepEqual(cases.map(({ filename, document }) => ({ filename, document })), fromA6());
const summaries = [];
let runs = 0;
const measure = () => ({ lines: 0, repeatedLines: 0, characters: 0 });
const base = measure();
const composition = measure();
const repeatKinds = {};

function add(counts, text) {
  const lines = text.split('\n');
  counts.lines += lines.length;
  counts.repeatedLines += lines.length - new Set(lines).size;
  counts.characters += [...text].length;
}

for (const { filename, wires } of cases) {
  const original = structuredClone(wires);
  const hasValue = wires.some(row => row.type === 'exec.observed_relation_value');
  for (const labeled of hasValue ? [false, true] : [false]) {
    const options = labeled ? { knowledgeStore: { displayLabel: iri => names.get(iri) } } : {};
    const baseline = realizeNativeObservations(wires, options);
    const grouped = realizeNativeObservations(wires, { ...options, composeRepeated: true });
    const alpha = realizeNativeObservations(renamed(wires), { ...options, composeRepeated: true });
    verifyRealization(original, baseline, labeled ? { names, requireLabels: true } : undefined);
    assert.equal(grouped.text, alpha.text);
    assert.equal(grouped.status, baseline.status);
    assert.deepEqual(wires, original);
    assert.deepEqual(grouped.circuit.wires.slice(0, wires.length), original);
    assert.deepEqual(grouped.sentences, baseline.sentences);
    assert.deepEqual(grouped.labels, baseline.labels);
    assert.deepEqual(grouped.slots, baseline.slots);
    assert.deepEqual(attrValues(grouped.reply, 'group'), grouped.groups.map(group => group.id));
    assert.deepEqual(attrValues(grouped.reply, 'sentence'), baseline.sentences.map(row => row.id));

    const groupByMember = new Map();
    for (const group of grouped.groups) {
      const members = attrValues(group, 'member').map(id => grouped.circuit.get(id));
      assert.ok(members.length > 1);
      assert.ok(members.every(row => row.type === 'cnl.native_sentence'));
      assert.equal(new Set(members.map(row => field(row, 'template'))).size, 1);
      assert.equal(new Set(members.map(row => field(row, 'text'))).size, 1);
      assert.equal(new Set(members.map(row => field(row, 'source'))).size, members.length);
      const source = grouped.circuit.get(field(members[0], 'source'));
      const kind = source.type === 'exec.observed_relation_value' ? 'observations' : 'pending';
      if (kind === 'observations') {
        for (const member of members) {
          const edge = grouped.circuit.get(field(member, 'source'));
          for (const key of ['obligation', 'subject', 'predicate']) assert.equal(field(edge, key), field(source, key));
        }
      }
      repeatKinds[kind] = (repeatKinds[kind] ?? 0) + 1;
      for (const member of members) {
        assert.ok(!groupByMember.has(member.id));
        groupByMember.set(member.id, group);
      }
    }
    const realized = [...new Set(grouped.sentences.map(row => groupByMember.get(row.id) ?? row))];
    assert.equal(grouped.text, realized.map(row => field(row, 'text')).join('\n'));
    add(base, baseline.text);
    add(composition, grouped.text);
    runs++;
    if (grouped.groups.length) summaries.push({ filename, labeled, baseline: baseline.text,
      alternative: grouped.text, evidence: evidenceView(wires, labeled ? names : new Map()) });
  }
}
const fixtureSha256 = inventoryHash(cases);
if (values.packet) {
  const hash = text => createHash('sha256').update(text).digest('hex');
  const sample = summaries.map((row, index) => {
    const id = `R${String(index + 1).padStart(2, '0')}`;
    const reverse = Number.parseInt(hash(row.filename + row.labeled).slice(0, 1), 16) % 2;
    const replies = reverse ? [row.alternative, row.baseline] : [row.baseline, row.alternative];
    return { review: { id, evidence: row.evidence, A: replies[0], B: replies[1] },
      key: { id, fixture: row.filename, labeled: row.labeled, grouped: reverse ? 'A' : 'B' } };
  });
  writeFileSync(values.packet, JSON.stringify(sample.map(row => row.review), null, 2) + '\n');
  writeFileSync(values.packet + '.key', JSON.stringify(sample.map(row => row.key), null, 2) + '\n');
}
console.log(JSON.stringify({ fixtureSha256, fixtures: cases.length, runs, changed: summaries.length, groups: repeatKinds, base, composition }, null, 2));
