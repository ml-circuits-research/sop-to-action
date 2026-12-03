import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';

export const browserV1Digest = '1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84';

export async function resolvePinnedBrowserPack(expectedSha256, {
  directory = new URL('../../../knowledge/data/', import.meta.url),
} = {}) {
  if (typeof expectedSha256 !== 'string' || !/^[a-f0-9]{64}$/u.test(expectedSha256)) {
    throw new TypeError('Expected a lowercase SHA-256 digest for the browser SQLite pack');
  }

  const filenames = expectedSha256 === browserV1Digest
    ? ['browser-v1.sqlite', 'browser.sqlite']
    : ['browser.sqlite', 'browser-v1.sqlite'];
  const inspected = [];
  for (const filename of filenames) {
    const path = new URL(filename, directory);
    const hash = createHash('sha256');
    try {
      for await (const chunk of createReadStream(path)) hash.update(chunk);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      inspected.push(`${filename} (missing)`);
      continue;
    }
    const actual = hash.digest('hex');
    if (actual === expectedSha256) return path;
    inspected.push(`${filename} (SHA-256 ${actual})`);
  }

  throw new Error(`Browser SQLite pack SHA-256 ${expectedSha256} unavailable: ${inspected.join(', ')}`);
}
