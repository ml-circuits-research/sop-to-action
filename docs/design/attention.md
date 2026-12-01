# Attention: the per-turn working set (design note, M3)

Status: implemented. Code: `src/knowledge/semantic-prefetch.mjs`, `src/knowledge/catalog.mjs`
(`vsaQueryVector` / `vsaCandidateVector` / `matchPracticalQa`), `src/strategies/shared-grounding.mjs`
(`groundCircuit`), `src/index.mjs` (`createSynthesizer({ vsaIndexPath })` / `SOP_VSA_INDEX`).
Policy data: `knowledge/rules/retrieval/salience.sop` (`kind=fusion` rows).

## The critique (parked 2026-12-01, "lazy load is not attention")

The catalog is lazy: a shard enters the circuit only when a token of the turn happens to name a wire
in it (`ensureWordLoaded` -> shard). Two consequences follow, and both showed up in the failure
analysis:

1. **Attention is decided before reasoning, by accident.** Whatever the turn's *words* point at is
   what the strategy can see. A paraphrase ("which body circles a planet and shines at night?") names
   nothing, so no shard is loaded, so retrieval has nothing to rank — the answer is either a
   tangent or a clarification.
2. **A loaded shard is sticky for the turn.** A noisy word ("mercury", "fish") pulls an unrelated
   shard into attention and the strategy then has to *reason its way out* of a context it should
   never have entered.

"Load lazily what a keyword mentions" is not an attention mechanism: it is a dictionary lookup whose
failure mode is silence.

## The implemented answer: bounded prefetch BEFORE the strategy

One deterministic pass per turn, right after the intent layer produced `turn.intent` and before any
solver runs:

```
turn text + intent targets ──► VSA attention vector (superposition of content stems)
     │
     ├─ (a) entity profiles of the intent targets and of the session focus (user-origin only)
     │        VsaIndex.topEntitiesForTokens(seeds, lshLimit, prefetch_min_cos)
     ├─ (b) one-hop kind/parent expansion of what (a) found (is_a, kind, class, instance_of, …),
     │        skipping tokens whose catalog fan-out exceeds prefetch_hub_fanout
     └─ (c) LSH top-k of the whole turn vector
                     │
                     ├─ every candidate must reach prefetch_min_cos
                     ├─ ranked (intent > focus > LSH > expanded, then by cosine, then by name)
                     └─ capped at prefetch_top_k
                                    │
                                    ▼
                    (shardId, wireId) working set -> catalog.loadShard(...)
                                    │
                                    ▼
                       the strategy runs with that set resident
```

Properties that made this the chosen shape:

- **Bounded.** The bound is `prefetch_top_k` (default 24), not the size of the knowledge base, and
  the LSH pool is `prefetch_lsh_limit`. Cost per turn is a few LSH probes plus at most k shard loads.
- **Deterministic.** No clock, no randomness; every collection is sorted before it is read, so the
  same turn against the same index yields the same working set (`test/vsa-retrieval.test.mjs`).
- **Data-driven.** All five knobs are `salience.rule kind=fusion` slots. The code carries no
  threshold; changing `prefetch_min_cos` in the SOP changes the working set and nothing else.
- **Silent when absent.** No index (or `w_vsa_cos=0` for the *ranking* half) is the pre-M3 behaviour,
  byte for byte. The prefetch and the fusion are opt-in (`vsaIndexPath` / `SOP_VSA_INDEX`).
- **Turn-scoped.** `ensureWorkingSet` memoizes on the turn context, and the bypass set is explicit: a
  `meta_self` turn (praise/thanks/self questions), an instruct-only turn, and any turn the salience
  policy refuses retrieval for never load anything — there is no fact to attend to.

## The other half: salience in the ranking

Loading a wider working set only helps if the ranker can prefer the semantically close candidate. The
same policy rows give `matchPracticalQa` three rules (no threshold in JS):

| rule | meaning |
| --- | --- |
| `w_vsa_cos` | weight of the cosine in the candidate score blend (`score += w_vsa_cos * cos`) |
| `vsa_min_cos` | veto: a candidate below the floor is not a usable answer |
| `vsa_paraphrase_admit_cos` | rescue: a candidate with a poor lexical match is admitted at this cosine |
| `vsa_exclude_slots` | slots (`myth`) that may never be *semantically* admitted for the listed `q_kind`s |

`w_vsa_cos=0.0` ships deliberately: the semantic space must be validated on the eval set before it
is allowed to move a score. Enabling it is a one-line data change, not a code change.

## What remains open

- **Cross-turn decay.** The working set is recomputed per turn; there is no decayed carry-over of
  the *previous* turn's working set. A follow-up that only says "why?" re-derives from session focus
  instead of reusing the parent set, which costs recall on multi-turn chains.
- **QUD-driven expansion.** `episodic-qud` maintains the question under discussion but the prefetch
  does not read it: expansion is one hop over kinds, not over the QUD structure (contrast, cause).
- **Hub policy.** Hubs are skipped by fan-out; a page-rank style weight instead of a hard skip would
  keep the useful part of a hub ("moon" is a hub and still the right answer).
- **Calibration.** `prefetch_min_cos=0.30` on the real index is conservative: the M1 index's entity
  cosines for a paraphrase reach ~0.22, so the prefetch stays silent for exactly the turns it was
  built for. Lowering it without a veto would admit noise; the honest fix is a better entity profile
  (more wires per entity), not a lower floor.
