import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const allowed = new Set(['bound', 'ambiguous', 'unknown', 'nonreferential']);
const targetKinds = new Set(['text', 'artifact', 'preference']);
const stableId = /^[a-z][a-z0-9-]+$/u;

function requireGold(condition, row, message) {
  if (!condition) throw new Error(row + ': ' + message);
}

function verifySpan(turns, span, where) {
  const turn = turns[span?.turn];
  requireGold(Number.isInteger(span?.turn) && typeof turn === 'string', where, 'invalid turn index');
  requireGold(Number.isInteger(span.start) && Number.isInteger(span.end)
    && span.start >= 0 && span.start < span.end && span.end <= turn.length, where, 'invalid UTF-16 interval');
  requireGold(typeof span.text === 'string' && span.text.trim() === span.text
    && turn.slice(span.start, span.end) === span.text, where, 'source mismatch');
  requireGold(span.text.isWellFormed(), where, 'span splits a Unicode character');
}

function overlaps(left, right) {
  return left.turn === right.turn && left.start < right.end && right.start < left.end;
}

export function validateCases(rows) {
  requireGold(Array.isArray(rows) && rows.length > 0, 'panel', 'no cases');
  const ids = new Set();
  const counts = Object.fromEntries([...allowed].map(status => [status, 0]));
  for (const row of rows) {
    const { id, turns, referring, expected, targets = [], artifacts = [] } = row;
    requireGold(typeof id === 'string' && stableId.test(id) && !ids.has(id), id, 'invalid or duplicate case ID');
    ids.add(id);
    requireGold(Array.isArray(turns) && turns.length > 0 && turns.every(turn =>
      typeof turn === 'string' && turn.trim() !== '' && turn.isWellFormed()
      && !turn.includes(id) && !/<(?:referring|antecedent|gold)(?:\s|>)/iu.test(turn)), id, 'invalid or annotated user text');
    requireGold(allowed.has(expected), id, 'invalid expected outcome');
    requireGold(Array.isArray(targets) && Array.isArray(artifacts)
      && (expected === 'bound' ? targets.length === 1 : expected === 'ambiguous' ? targets.length > 1 : !targets.length),
    id, 'target count disagrees with expected outcome');
    verifySpan(turns, referring, id + ' referring');
    const artifactIds = new Set();
    for (const artifact of artifacts) {
      requireGold(typeof artifact.id === 'string' && stableId.test(artifact.id) && !artifactIds.has(artifact.id)
        && !turns.some(turn => turn.includes(artifact.id)), id, 'invalid, duplicate, or leaked artifact ID');
      verifySpan(turns, artifact.anchor, id + ' artifact anchor');
      requireGold(typeof artifact.kind === 'string' && artifact.kind.length > 0
        && artifact.turn === artifact.anchor.turn && artifact.turn < referring.turn, id, 'invalid artifact provenance');
      artifactIds.add(artifact.id);
    }
    const targetsSeen = new Set();
    const artifactsUsed = new Set();
    for (const target of targets) {
      requireGold(targetKinds.has(target.kind), id, 'invalid target kind');
      let key;
      if (target.kind === 'artifact') {
        requireGold(artifactIds.has(target.artifact) && !target.mention, id, 'unknown or mixed artifact target');
        key = target.artifact;
        artifactsUsed.add(key);
      } else {
        verifySpan(turns, target.mention, id + ' antecedent');
        const { turn, start, end } = target.mention;
        requireGold(!target.artifact && turn <= referring.turn && !overlaps(target.mention, referring),
          id, 'antecedent overlaps its reference or comes from a later turn');
        key = [turn, start, end].join('/');
      }
      requireGold(!targetsSeen.has(key), id, 'duplicate antecedent');
      targetsSeen.add(key);
    }
    requireGold(artifactsUsed.size === artifactIds.size, id, 'unused artifact declaration');
    counts[expected]++;
  }
  return counts;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const rows = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
  console.log(JSON.stringify({ rows: rows.length, ...validateCases(rows) }, null, 2));
}
