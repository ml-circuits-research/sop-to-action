import { readFileSync } from 'node:fs';
import { parseSop } from '../../../kernel/src/sop.mjs';
import { digest } from '../../../semantics/eval/native-event-frames/source.mjs';

const bytes = readFileSync(new URL('../../../../knowledge/stages/native-methods/catalog.sop', import.meta.url));
export const defaultMethods = parseSop(bytes.toString('utf8'));
export const methodCatalogSha256 = digest(bytes);
