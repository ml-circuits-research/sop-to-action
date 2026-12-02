import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const primary = readFileSync(new URL('./panel.json', import.meta.url));
const followUps = readFileSync(new URL('./pronoun-panel.json', import.meta.url));
const rows = JSON.parse(primary);
export const panel = [...rows, ...JSON.parse(followUps).map(({ id, revision }) => ({
  ...rows.find(row => row.id === id),
  id: id + '-pronoun',
  revisions: [revision],
  diagnostic: true,
}))];
export const digest = createHash('sha256').update(primary).update(followUps).digest('hex');
