import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { digest } from '../../../../eval/external/sample.mjs';
import { loadNaturalDialogues } from './inputs.mjs';

const root = new URL('../../../../', import.meta.url);
const cacheDirectory = new URL('.cache/natural-dialogues/', root);
const capturePath = new URL('original-wildchat.json', cacheDirectory);
const revision = '7d6490e462285cf85d91eabea0f9a954fbddcd1f';

async function select() {
  const { conversations } = await loadNaturalDialogues();
  const selected = conversations.filter(caseRecord => caseRecord.pool === 'wildchat-1m' && caseRecord.rows.length > 1);
  const cases = Object.fromEntries(selected.map(caseRecord => [caseRecord.id, caseRecord.rows.map(row => row.text)]));
  return { selected, request: { cases, inputDigest: digest(JSON.stringify(cases)) } };
}

export async function loadOriginalWildChatDialogues() {
  const { selected, request } = await select();
  const { version, revision: recalledRevision, inputDigest, outcomes, pairs, replies } = JSON.parse(readFileSync(capturePath, 'utf8'));
  assert.equal(version, 1);
  assert.equal(recalledRevision, revision);
  assert.equal(inputDigest, request.inputDigest);
  assert.deepEqual(Object.keys(outcomes).sort(), selected.map(row => row.id).sort());
  const conversations = [];
  const byOutcome = {};
  const precedingPairsByOutcome = {};
  for (const caseRecord of selected) {
    const outcome = outcomes[caseRecord.id];
    byOutcome[outcome] = (byOutcome[outcome] ?? 0) + 1;
    precedingPairsByOutcome[outcome] = (precedingPairsByOutcome[outcome] ?? 0) + caseRecord.rows.length - 1;
    const original = replies[caseRecord.id];
    if (outcome !== 'eligible') {
      assert.equal(original, undefined);
      continue;
    }
    assert.ok(Array.isArray(original) && original.length === caseRecord.rows.length - 1
      && original.every(reply => typeof reply === 'string' && reply.trim()));
    conversations.push({ ...caseRecord, rows: caseRecord.rows.map(({ text, parse }, offset) => ({
      text, parse, assistant: original[offset] ?? null,
    })) });
  }
  assert.equal(Object.keys(replies).length, conversations.length);
  assert.deepEqual(precedingPairsByOutcome, pairs);
  const summary = { revision, inputDigest, selectedConversations: selected.length,
    eligibleConversations: conversations.length, byOutcome, precedingPairsByOutcome };
  return { conversations, summary };
}

async function recover() {
  const { request } = await select();
  const input = JSON.stringify(request);
  const python = spawnSync('python3', [fileURLToPath(new URL('./original-wildchat.py', import.meta.url))], {
    input, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', PYTHONPATH: fileURLToPath(new URL('.cache/wildchat-python/', root)) },
  });
  if (python.error) throw python.error;
  if (python.status !== 0) throw new Error(python.stderr.trim() || 'Original WildChat prefix recovery failed');
  const capture = JSON.parse(python.stdout);
  assert.equal(capture.inputDigest, request.inputDigest);
  mkdirSync(cacheDirectory, { recursive: true, mode: 0o700 });
  const temporaryDirectory = mkdtempSync(fileURLToPath(new URL('original-', cacheDirectory)));
  try {
    const temporary = temporaryDirectory + '/capture.json';
    writeFileSync(temporary, JSON.stringify(capture) + '\n', { mode: 0o600 });
    renameSync(temporary, capturePath);
  } finally {
    rmSync(temporaryDirectory, { recursive: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, ...extra] = process.argv.slice(2);
  if (extra.length || !['--recover', '--summary'].includes(mode)) {
    throw new Error('Usage: node original-wildchat.mjs --recover | --summary');
  }
  if (mode === '--recover') await recover();
  console.log(JSON.stringify((await loadOriginalWildChatDialogues()).summary, null, 2));
}
