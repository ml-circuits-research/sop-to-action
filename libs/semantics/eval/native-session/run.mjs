import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { attrFirst, formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { openConversationHistory } from '../../../memory/src/history.mjs';
import { createNativeSemanticSession } from '../../src/native-session.mjs';
import { verifyContext } from './audit.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';

const { values } = parseArgs({ options: { percent: { type: 'string' }, seed: { type: 'string' } } });
const { conversations, metadata, provenance } = loadNativeDialogues({ percent: Number(values.percent ?? 100), seed: values.seed });
const directory = mkdtempSync(join(tmpdir(), 'olivaw-native-session-gate-'));
const memory = openConversationHistory();
const disk = openConversationHistory({ storage: 'sqlite', path: join(directory, 'eval.sqlite') });
const empty = openConversationHistory();
const [disabled] = parseSop('@control session.syntax_window frames=0');
const sums = () => ({ conversations: 0, turns: 0, turnsWithPriorSyntax: 0, turnsWithSites: 0,
  priorFramesRead: 0, sites: 0, sitesWithOptions: 0, sitesWithOneOption: 0, sitesWithMultipleOptions: 0,
  options: 0, historicalOptions: 0, localOptions: 0, sitesWithHistory: 0, sitesWithOnlyLocal: 0,
  sitesWithOneMostRecent: 0, sitesWithTiedMostRecent: 0, sitesWithOlderAlternatives: 0,
  turnsWithOptions: 0, turnsWithIdenticalBackendOutput: 0 });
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
      const localOptions = result => result.participantOptions.filter(wire => attrFirst(wire, 'source') === 'local');
      assert.deepEqual(control.participantOptions, localOptions(local));
      const readFrames = local.session.positionsRead.map(position => {
        assert.ok(position > 0 && position < current.position);
        return previous[position - 1];
      });
      verifyContext(local, current.syntax, readFrames);
      const bySite = new Map(local.participantSites.map(wire => [wire.id, []]));
      const options = new Map(local.participantOptions.map(option => [option.id, option]));
      for (const preference of local.participantPreferences) {
        const option = options.get(attrFirst(preference, 'option'));
        bySite.get(attrFirst(option, 'site')).push(attrFirst(preference, 'tier'));
      }
      const tiers = [...bySite.values()];
      const counts = tiers.map(list => list.length);
      const recent = tiers.map(list => list.filter(tier => tier === 'most_recent_history').length);
      const localCount = localOptions(local).length;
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
        count.historicalOptions += local.participantOptions.length - localCount;
        count.localOptions += localCount;
        count.sitesWithHistory += recent.filter(n => n > 0).length;
        count.sitesWithOneMostRecent += recent.filter(n => n === 1).length;
        count.sitesWithTiedMostRecent += recent.filter(n => n > 1).length;
        count.sitesWithOlderAlternatives += tiers.filter(list => list.includes('earlier_history')).length;
        count.sitesWithOnlyLocal += tiers.filter(list => list.length && list.every(tier => tier === 'local_context')).length;
        count.turnsWithOptions += Number(local.participantOptions.length > 0);
        count.turnsWithIdenticalBackendOutput++;
      }
      hash.update(formatSop(persisted.circuit.wires)).update('\0');
      previous.push({ id: local.session.frame, position: current.position, speaker: current.speaker, syntax: current.syntax });
    }
  }
} finally {
  memory.close();
  disk.close();
  empty.close();
  rmSync(directory, { recursive: true, force: true });
}
console.log(JSON.stringify({ corpus: 'frozen natural dialogue syntax', prefix: 'previous native user circuits only',
  nativePack: provenance.sha256, ...(metadata && { sample: metadata }),
  digest: hash.digest('hex'), all, byPool }, null, 2));
