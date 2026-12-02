// One-off Sol review of redacted form, language cues and safety indicators.
// Positions are fixed by the selection checksum. These are descriptive labels,
// never exclusions from replay or semantic grades.
const selectionDigest = 'bc4cd234ef0a550276c6f5f6dba051d13d8b2af90090293e40c68f7b1ac60129';
const combined = new Set([8, 9, 10, 13, 16, 22]);
const concise = new Set([2, 22]);
const unclear = new Set([12]);

export function naturalReview(digest, position) {
  if (digest !== selectionDigest || !Number.isInteger(position) || position < 1 || position > 23) return null;
  return {
    reviewEligible: true,
    sourcePresent: true,
    operation: unclear.has(position) ? 'unclear'
      : combined.has(position) ? 'combined' : concise.has(position) ? 'concise_only' : 'tone_only',
  };
}
