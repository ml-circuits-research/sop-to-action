import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export async function withBrowserPackLock(path, action) {
  const lock = path + '-install-lock';
  try { mkdirSync(lock); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw new Error('Browser pack publication is locked: ' + lock, { cause: error });
  }
  try {
    writeFileSync(join(lock, 'pid'), String(process.pid) + '\n', { flag: 'wx' });
    return await action();
  } finally {
    rmSync(lock, { recursive: true });
  }
}
