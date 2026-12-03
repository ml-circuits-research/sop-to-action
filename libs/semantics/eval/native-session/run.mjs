import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { attrFirst, formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { openConversationHistory } from '../../../memory/src/history.mjs';
import { createNativeSemanticSession } from '../../src/native-session.mjs';
import { loadNaturalDialogues } from '../natural-dialogues/inputs.mjs';

const { conversations } = await loadNaturalDialogues();
const directory = mkdtempSync(join(tmpdir(), 'olivaw-native-session-gate-'));
const memory = openConversationHistory();
const disk = openConversationHistory({ storage: 'sqlite', path: join(directory, 'eval.sqlite') });
const empty = openConversationHistory();
const [disabled] = parseSop('@control session.syntax_window frames=0');
const sums = () => ({ conversations: 0, turns: 0, turnsWithPriorSyntax: 0, turnsWithSites: 0,
  priorFramesRead: 0, sites: 0, sitesWithOptions: 0, sitesWithOneOption: 0, sitesWithMultipleOptions: 0,
  options: 0, turnsWithOptions: 0, turnsWithIdenticalBackendOutput: 0 });
const all = sums();
const byPool = {};
const hash = createHash('sha256');
try {
  for (const { key, pool, rows } of conversations) {
    const sessions = [memory, disk, empty].map(history => createNativeSemanticSession({
      history, sessionId: key, ...(history === empty && { windowPolicy: disabled }),
    }));
    const buckets = [all, byPool[pool] ??= sums()];
    for (const count of buckets) count.conversations++;
    const previous = [];
    for (const [offset, { parse }] of rows.entries()) {
      const current = { position: offset + 1, speaker: 'user', syntax: parseSop(parse.sop ?? '') };
      const [local, persisted, control] = sessions.map(session => session.turn(current));
      assert.deepEqual(local.circuit.wires, persisted.circuit.wires);
      assert.deepEqual(local.session, persisted.session);
      assert.deepEqual(local.roots, control.roots);
      assert.deepEqual(local.participantSites, control.participantSites);
      assert.equal(control.participantOptions.length, 0);
      const bySite = new Map(local.participantSites.map(wire => [wire.id, 0]));
      const visited = new Set();
      for (const option of local.participantOptions) {
        const siteId = attrFirst(option, 'site');
        assert.ok(bySite.has(siteId));
        assert.ok(!visited.has(option.id));
        visited.add(option.id);
        bySite.set(siteId, bySite.get(siteId) + 1);
        const frame = local.circuit.get(attrFirst(option, 'frame'));
        const position = Number(attrFirst(frame, 'position'));
        assert.ok(local.session.positionsRead.includes(position));
        assert.ok(position > 0 && position < current.position);
        assert.equal(attrFirst(frame, 'key'), previous[position - 1].id);
        const nominal = local.circuit.get(attrFirst(option, 'nominal'));
        assert.equal(nominal.type, 'syntax.nominal');
        const prior = previous[position - 1].syntax;
        assert.ok(prior.some(wire => wire.type === 'syntax.nominal' && attrFirst(wire, 'head') === attrFirst(nominal, 'head')));
      }
      const counts = [...bySite.values()];
      for (const count of buckets) {
        count.turns++;
        count.turnsWithPriorSyntax += Number(previous.some(frame => frame.syntax.length));
        count.turnsWithSites += Number(counts.length > 0);
        count.priorFramesRead += local.session.positionsRead.length;
        count.sites += counts.length;
        count.sitesWithOptions += counts.filter(n => n > 0).length;
        count.sitesWithOneOption += counts.filter(n => n === 1).length;
        count.sitesWithMultipleOptions += counts.filter(n => n > 1).length;
        count.options += local.participantOptions.length;
        count.turnsWithOptions += Number(local.participantOptions.length > 0);
        count.turnsWithIdenticalBackendOutput++;
      }
      hash.update(formatSop(persisted.circuit.wires)).update('\0');
      previous.push({ id: local.session.frame, syntax: current.syntax });
    }
  }
} finally {
  memory.close();
  disk.close();
  empty.close();
  rmSync(directory, { recursive: true, force: true });
}
console.log(JSON.stringify({ corpus: 'frozen natural dialogue syntax', prefix: 'previous native user circuits only',
  digest: hash.digest('hex'), all, byPool }, null, 2));
