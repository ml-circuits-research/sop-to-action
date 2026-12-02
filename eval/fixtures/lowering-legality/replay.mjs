import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createSynthesizer } from '../../../src/runtime/program.mjs';
import { loadSyntaxSnapshot, replaySyntaxReader } from '../../external/syntax-snapshot.mjs';
import { seed, select } from '../information-transfer/select.mjs';

export async function replayInformationPanel(consume, requestedPack) {
  const pack = requestedPack ? resolve(requestedPack)
    : fileURLToPath(new URL('../../../knowledge/data/browser.sqlite', import.meta.url));
  if (!existsSync(pack)) throw new Error('Install the SQLite browser pack or pass --pack');
  const snapshot = loadSyntaxSnapshot(new URL('../information-transfer/brainvss.json', import.meta.url));
  const { rows, manifestDigest } = select();
  const reader = replaySyntaxReader(snapshot, rows, {
    pool: 'wildchat-1m', manifestDigest, percent: 100, sampleSeed: seed, nlu: 'brainvss',
  });
  const app = await createSynthesizer({ nluReader: reader, sqlitePath: pack });
  const outcomes = [];
  try {
    for (const { id, family, turns: [prompt] } of rows) {
      const turn = await app.createSession().turn(prompt, { captureStages: true });
      outcomes.push(consume(turn, id, family));
    }
    reader.finish();
  } finally {
    await app.close();
  }
  return { outcomes, pack, snapshot: snapshot.parseDigest };
}
