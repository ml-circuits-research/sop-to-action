import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

const dispositions = ['approve', 'reject', 'uncertain'];

export function packetStatus(actual, saved) {
  if (!Array.isArray(actual?.cases) || !Array.isArray(saved?.cases)
    || actual.cases.length !== 8 || saved.cases.length !== 8) return 'stale-packet';
  const withoutCatalog = packet => ({
    ...packet, cases: packet.cases.map(({ catalogHash, ...content }) => content),
  });
  if (!isDeepStrictEqual(withoutCatalog(actual), withoutCatalog(saved))) return 'stale-packet';
  return actual.cases.some((item, index) => item.catalogHash !== saved.cases[index].catalogHash)
    ? 'stale-catalog' : 'current';
}

export function inspectReview(packet, rawPacket, review) {
  const hash = createHash('sha256').update(rawPacket).digest('hex');
  if (review === undefined) return { status: 'missing', hash };
  const ids = new Set(packet.cases.map(row => row.caseId));
  const judgments = review?.judgments;
  if (review?.packetSha256 !== hash || review.stage !== packet.stage || !Array.isArray(judgments)
    || ids.size !== packet.cases.length || judgments.length !== ids.size
    || new Set(judgments.map(row => row?.caseId)).size !== ids.size
    || judgments.some(row => !ids.has(row?.caseId) || !dispositions.includes(row.judgment))) {
    return { status: 'invalid', hash };
  }
  return { status: 'valid', hash, byDisposition: Object.fromEntries(dispositions.map(disposition =>
    [disposition, judgments.filter(row => row.judgment === disposition).map(row => row.caseId)])) };
}
