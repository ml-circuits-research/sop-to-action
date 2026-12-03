import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { interpretSemanticGoals } from '../../../semantics/src/interpret-goals.mjs';
import { evaluateFixture, readFixture } from '../../../semantics/eval/official-benchmarks/fixtures.mjs';
import { digest, pools } from './fixtures.mjs';

const official = new URL('../../../semantics/eval/official-benchmarks/', import.meta.url);

export function readSource(pool, filename) {
  assert.ok(pools.includes(pool));
  assert.match(filename, /^\d{4}-\d{2}\.md$/u);
  return readFixture(pool, filename, readFileSync(new URL(pool + '/cases/' + filename, official), 'utf8')).item;
}

export function sourceCases(pool) {
  assert.ok(pools.includes(pool));
  return readdirSync(new URL(pool + '/cases/', official)).sort().map(filename => ({ filename, item: readSource(pool, filename) }));
}

export function sourceIdentity(item, filename) {
  const snapshot = { current: item.current, earlier: item.prior };
  return { pool: item.pool, filename, promptDigest: item.promptDigest, sourceDigest: digest(JSON.stringify(snapshot)) };
}

/** Reconstruct A2 from the current and earlier native wires only. */
export function semanticInput(item, strategy) {
  evaluateFixture(item);
  const { syntax, position, speaker } = item.current;
  let id = 'official.current';
  const ids = new Set(syntax.map(wire => wire.id));
  while (ids.has(id)) id += '.next';
  const input = [...syntax, { id, type: 'dialogue.current', attrs: { position: [String(position)], speaker: [speaker] } }];
  const priorFrames = item.prior.map(frame => ({ ...frame, id: item.pool + '/' + item.id + '/m' + frame.position }));
  return interpretSemanticGoals(input, { priorFrames, strategy });
}
