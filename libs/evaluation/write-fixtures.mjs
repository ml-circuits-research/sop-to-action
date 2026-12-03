import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readStageCase, stageCaseDirectory, stageCaseFilename, writeStageCase } from './markdown.mjs';

export function writeAuthoredCases(fixtures, { path, defaultCommand, checkOrigin }) {
  const [command = defaultCommand, ...extra] = process.argv.slice(2);
  if (extra.length || !['--check', '--write'].includes(command)) {
    throw new Error('Usage: node tools/' + basename(fileURLToPath(path)) + ' [--check|--write]');
  }
  const stageCounts = new Map();
  const expectedFiles = new Map();
  const ids = new Set();
  for (const fixture of fixtures) {
    if (ids.has(fixture.id)) throw new Error('Duplicate fixture ID ' + fixture.id);
    ids.add(fixture.id);
    const directory = fileURLToPath(stageCaseDirectory(fixture.stage));
    const filename = stageCaseFilename(fixture.id);
    if (!expectedFiles.has(directory)) expectedFiles.set(directory, new Set());
    expectedFiles.get(directory).add(filename);
    const target = join(directory, filename);
    const content = writeStageCase(fixture);
    if (command === '--write') {
      mkdirSync(directory, { recursive: true });
      writeFileSync(target, content);
    } else if (readFileSync(target, 'utf8') !== content) {
      throw new Error('Fixture differs from the authoring contract: ' + target);
    }
    stageCounts.set(fixture.stage, (stageCounts.get(fixture.stage) ?? 0) + 1);
  }
  if (command === '--check' && checkOrigin) {
    for (const [directory, expected] of expectedFiles) {
      for (const filename of readdirSync(directory)) {
        if (!filename.endsWith('.md') || expected.has(filename)) continue;
        const target = join(directory, filename);
        const { origin, resultPolicy } = readStageCase(readFileSync(target, 'utf8'));
        if (resultPolicy !== 'exploration' && origin.startsWith(checkOrigin)) {
          throw new Error('Unexpected generated fixture: ' + target);
        }
      }
    }
  }
  console.log(JSON.stringify(Object.fromEntries(stageCounts)));
}
