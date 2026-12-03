import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { basename, join } from 'node:path';

// Resolve an installation symlink before starting the worker. The returned
// path is the one passed to that worker, even if the installation changes.
export function pinModelDirectory(directory) {
  const path = realpathSync(directory);
  const sha256 = createHash('sha256').update(readFileSync(join(path, 'model.pt'))).digest('hex');
  return { path, identity: { name: basename(path), sha256 } };
}
