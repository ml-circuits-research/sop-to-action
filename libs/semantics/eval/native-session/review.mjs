import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { openConversationHistory } from '../../../memory/src/history.mjs';
import { createNativeSemanticSession } from '../../src/native-session.mjs';
import { loadNativeDialogues } from '../natural-dialogues/native-inputs.mjs';

const { conversations } = await loadNativeDialogues();
const history = openConversationHistory();
const strata = new Map();
const hash = text => createHash('sha256').update(text).digest('hex');
try {
  for (const { key, rows } of conversations.filter(c => c.pool === 'fixed')) {
    const session = createNativeSemanticSession({ history, sessionId: key });
    const previous = [];
    for (const [index, { parse }] of rows.entries()) {
      const syntax = parseSop(parse.sop ?? '');
      const result = session.turn({ syntax, position: index + 1, speaker: 'user' });
      const prior = previous.slice(-4);
      previous.push(syntax);
      if (!syntax.length || syntax.length > 28 || prior.some(wires => wires.length > 28)) continue;
      const family = result.participantOptions.length ? 'context-option' : result.participantSites.length ? 'open-site'
        : result.roots.length > 1 ? 'multiple' : result.roots.length === 1 ? 'single' : 'unresolved';
      if (!strata.has(family)) strata.set(family, []);
      const evidence = result.circuit.wires.filter(wire => wire.type.startsWith('sem.'));
      const scopes = result.goalCircuits.map(circuit => circuit.wires[0].id);
      strata.get(family).push({ key, rank: hash('native-review-v1/' + key + '/' + index), sample: {
        currentPosition: index + 1, current: formatSop(syntax), prior: prior.map((wires, i) => ({
          position: index + 1 - prior.length + i, speaker: 'user', syntax: formatSop(wires) })),
        semantic: formatSop(evidence), roots: scopes,
      } });
    }
  }
} finally { history.close(); }

const used = new Set();
const selected = [];
for (const [family, limit] of [['context-option', 3], ['multiple', 3], ['open-site', 2], ['single', 2], ['unresolved', 2]]) {
  const rows = (strata.get(family) ?? []).sort((a, b) => a.rank.localeCompare(b.rank));
  let n = 0;
  for (const { key, rank, sample } of rows) {
    if (used.has(key)) continue;
    used.add(key);
    selected.push({ rank, sample });
    if (++n === limit) break;
  }
}
const entries = selected.sort((a, b) => a.rank.localeCompare(b.rank)).map(({ sample }, i) => ({
  case: 'N' + (i + 1), ...sample,
}));
const directory = new URL('../../../../.cache/native-circuit-review/', import.meta.url);
mkdirSync(directory, { recursive: true, mode: 0o700 });
chmodSync(directory, 0o700);
const bytes = JSON.stringify(entries, null, 2) + '\n';
const path = new URL('packet.json', directory);
writeFileSync(path, bytes, { mode: 0o600 });
chmodSync(path, 0o600);
console.log(JSON.stringify({ cases: entries.length, sha256: hash(bytes) }));
