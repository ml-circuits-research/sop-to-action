/**
 * Deterministic seeded PRNG (Mulberry32) for reproducible serendipity and weighted sampling.
 */
export function createRng(seed = 42) {
  let a = (Number(seed) >>> 0) || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    int(maxExclusive) {
      return Math.floor(next() * maxExclusive);
    },
    pickWeighted(items, weightFn = (x) => x.weight ?? 1) {
      if (!items?.length) return null;
      const weights = items.map((item) => Math.max(0.0001, Number(weightFn(item)) || 0));
      const total = weights.reduce((acc, w) => acc + w, 0);
      let r = next() * total;
      for (let i = 0; i < items.length; i++) {
        r -= weights[i];
        if (r <= 0) return items[i];
      }
      return items[items.length - 1];
    },
    sampleWeightedWithoutReplacement(items, k, weightFn = (x) => x.weight ?? 1) {
      const pool = [...items];
      const chosen = [];
      while (pool.length && chosen.length < k) {
        const pick = this.pickWeighted(pool, weightFn);
        if (!pick) break;
        chosen.push(pick);
        const idx = pool.indexOf(pick);
        pool.splice(idx, 1);
      }
      return chosen;
    },
  };
}
