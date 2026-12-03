import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const revision = '966cd89545d6b6acfd7638bc708b98261ca58e84';
const source = new URL(`https://huggingface.co/datasets/google/IFEval/resolve/${revision}/ifeval_input_data.jsonl`);
const expectedHash = '6a85310ca8ce15eff755aa08a3a4ff931c7e273e7515ebb3c492ea85fd8288f2';
const cache = new URL('../../../../../.cache/official-a2/', import.meta.url);
const download = new URL('ifeval-input-release.jsonl', cache);
const output = new URL('ifeval.json', cache);
const seed = 'ifeval-a2-220-v1';
const bands = [
  { name: 'short', max: 140, quota: 88 },
  { name: 'medium', max: 230, quota: 88 },
  { name: 'long', max: 512, quota: 44 },
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const normalize = prompt => prompt.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu, ' ');

async function readRelease() {
  try {
    return await readFile(download);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const response = await fetch(source, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error('IFEval input download returned HTTP ' + response.status);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(digest(bytes), expectedHash, 'Pinned IFEval input SHA-256');
  await writeFile(download, bytes, { mode: 0o600 });
  return bytes;
}

function validatedRows(bytes) {
  assert.equal(digest(bytes), expectedHash, 'Pinned IFEval input SHA-256');
  const rows = bytes.toString('utf8').trimEnd().split('\n').map(line => JSON.parse(line));
  assert.equal(rows.length, 541);
  const keys = new Set();
  for (const row of rows) {
    assert.ok(Number.isSafeInteger(row.key) && !keys.has(row.key), 'Unique official IFEval key');
    assert.ok(typeof row.prompt === 'string' && row.prompt.trim().length);
    assert.ok(Array.isArray(row.instruction_id_list) && row.instruction_id_list.length
      && row.instruction_id_list.every(tag => /^[a-z_]+:[a-z_]+$/u.test(tag)));
    keys.add(row.key);
  }
  return rows;
}

function prepare(rows) {
  const seen = new Set();
  const eligible = rows.toSorted((a, b) => a.key - b.key).flatMap(({ key, prompt, instruction_id_list }) => {
    const normalized = normalize(prompt);
    if (seen.has(normalized)) return [];
    seen.add(normalized);
    const length = [...prompt].length;
    const band = bands.find(({ max }) => length <= max);
    if (!band) return [];
    return [{ key, prompt, length, band, tags: [...new Set(instruction_id_list)].sort(), rank: digest(seed + '\0' + key) }];
  });
  const selected = [];
  const selectedKeys = new Set();
  const tagCounts = new Map();
  const bandCounts = new Map();
  const count = bands.reduce((total, band) => total + band.quota, 0);
  const coverage = ({ tags }) => tags.filter(tag => !tagCounts.has(tag)).length;
  const novelty = ({ tags }) => tags.reduce((score, tag) => score + 1 / (1 + (tagCounts.get(tag) ?? 0)), 0) / tags.length;
  for (let index = 0; index < count; index++) {
    const remaining = eligible.filter(row => !selectedKeys.has(row.key)
      && (bandCounts.get(row.band.name) ?? 0) < row.band.quota);
    remaining.sort((a, b) => coverage(b) - coverage(a) || novelty(b) - novelty(a) || a.rank.localeCompare(b.rank));
    const [chosen] = remaining;
    assert.ok(chosen, 'IFEval selection quotas are satisfiable');
    selected.push(chosen);
    selectedKeys.add(chosen.key);
    bandCounts.set(chosen.band.name, (bandCounts.get(chosen.band.name) ?? 0) + 1);
    for (const tag of chosen.tags) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  }
  assert.equal(new Set(selected.map(row => normalize(row.prompt))).size, count);
  assert.equal(tagCounts.size, new Set(rows.flatMap(row => row.instruction_id_list)).size);
  return { selected, eligible, tagCounts, bandCounts, normalizedUnique: seen.size };
}

assert.deepEqual(process.argv.slice(2), []);
await mkdir(cache, { recursive: true });
const release = await readRelease();
const { selected, eligible, tagCounts, bandCounts, normalizedUnique } = prepare(validatedRows(release));
const inputs = selected.map(({ key, prompt, tags }) => ({
  id: 'ifeval-' + key,
  category: tags.map(tag => tag.split(':')[0]).filter((family, index, all) => all.indexOf(family) === index).join('+'),
  turns: [prompt],
}));
const payload = JSON.stringify(inputs, null, 2) + '\n';
await writeFile(output, payload, { mode: 0o600 });
console.log(JSON.stringify({
  source: source.href, sourceSha256: expectedHash, officialRows: 541,
  normalizedUnique, eligible: eligible.length, prepared: inputs.length,
  tagCount: tagCounts.size, tagCounts: Object.fromEntries([...tagCounts].sort()),
  lengthBands: Object.fromEntries(bandCounts),
  codePoints: { min: Math.min(...selected.map(row => row.length)), max: Math.max(...selected.map(row => row.length)) },
  output: output.pathname, sha256: digest(payload),
}, null, 2));
