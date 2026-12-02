// Diagnose unmodified original requests with explicit communicative purpose.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { digest, readPool, sampleCases } from '../../external/sample.mjs';
import { loadSyntaxSnapshot, recordingSyntaxReader, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { createNluReader } from '../../../src/nlu/reader.mjs';
import { attrFirst } from '../../../src/core/sop.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const { values } = parseArgs({ options: { select: { type: 'boolean' }, record: { type: 'boolean' }, runtime: { type: 'string', default: root } } });
const file = resolve(root, '.cache/document-work/act-transfer.syntax.json');
const { cases, manifestDigest } = readPool('wildchat-1m');
const reserved = new Set(['general-transfer-01', 'conversation-transfer-02'].flatMap(seed => sampleCases(cases, 1, seed).map(row => row.id)));
const natural = JSON.parse(readFileSync(new URL('natural.json', import.meta.url)));
for (const row of natural) reserved.add(row.id);
const writing = /\b(?:draft|writ(?:e|ing)|compos(?:e|ing)|create|prepare)\b[^\n.!?]{0,100}\b(?:email|letter|note|message|post|announcement)\b/iu;
const purpose = /\b(?:asking|requesting|to ask|to request|thanking|to thank|informing|to inform)\b/iu;
const rows = cases.filter(({ id, turns }) => !reserved.has(id) && turns.length === 1 && turns[0].length <= 900
  && writing.test(turns[0]) && purpose.test(turns[0]));
const binding = { pool: 'wildchat-1m', manifestDigest, percent: 100, sampleSeed: 'document-act-transfer-01', nlu: 'brainvss' };
const metadata = { count: rows.length, selectionDigest: digest(JSON.stringify(rows.map(({id}) => id))) };
if (values.select) {
  console.log(JSON.stringify(metadata));
} else if (values.record) {
  const reader = recordingSyntaxReader(await createNluReader({ strategy: 'brainvss' }), rows);
  try {
    for (const { turns: [text] } of rows) await reader.parse(text);
    reader.save(file, binding);
  } finally { await reader.close(); }
} else {
  const reader = replaySyntaxReader(loadSyntaxSnapshot(file), rows, binding);
  const { createSynthesizer } = await import(pathToFileURL(resolve(values.runtime, 'src/index.mjs')));
  const app = await createSynthesizer({ nluReader: reader, sqlitePath: resolve(root, 'knowledge/data/browser.sqlite') });
  const counts = { goals: 0, audience: 0, purpose: 0, unresolvedGoals: 0, nonfiniteIntentPredicates: 0,
    directlyAttachedToRecognizedGoal: 0, groundedActs: 0, linkedCompositions: 0, statuses: {} };
  try {
    for (const { turns: [text] } of rows) {
      const turn = await app.createSession().turn(text);
      const { circuit } = turn;
      const goals = new Set(circuit.byType('plan.document_goal').map(wire => wire.id));
      const roles = new Set(circuit.byType('plan.document_role').filter(wire => goals.has(attrFirst(wire, 'goal')))
        .map(wire => attrFirst(wire, 'role')));
      const predicates = new Set(circuit.byType('syntax.clause').filter(wire => attrFirst(wire, 'form') === 'nonfinite'
        && /^(?:ask|request|thank|inform)(?:ing)?$/iu.test(attrFirst(wire, 'verb'))).map(wire => wire.id));
      const owners = new Set(circuit.byType('plan.document_goal').flatMap(wire => [attrFirst(wire, 'clause'), attrFirst(wire, 'artifact')]));
      counts.nonfiniteIntentPredicates += Number(predicates.size > 0);
      counts.directlyAttachedToRecognizedGoal += Number(circuit.byType('syntax.relation').some(wire =>
        predicates.has(attrFirst(wire, 'to')) && owners.has(attrFirst(wire, 'from'))));
      counts.groundedActs += Number(circuit.byType('plan.document_act').some(wire => goals.has(attrFirst(wire, 'goal'))));
      counts.goals += Number(goals.size > 0);
      counts.audience += Number(roles.has('audience'));
      counts.purpose += Number(roles.has('purpose'));
      counts.unresolvedGoals += Number(circuit.byType('plan.document_hole').some(wire => goals.has(attrFirst(wire, 'goal'))));
      const reply = circuit.byType('chat.reply')[0];
      const result = circuit.get(attrFirst(reply, 'source'));
      counts.linkedCompositions += Number(turn.meta.status === 'document_composed' && result?.type === 'tool.template_result'
        && attrFirst(result, 'value') === turn.reply);
      counts.statuses[turn.meta.status] = (counts.statuses[turn.meta.status] ?? 0) + 1;
    }
    reader.finish();
    console.log(JSON.stringify({ ...metadata, ...counts }, null, 2));
  } finally { await app.close(); }
}
