# VSA semantic space + coherence/weirdness metric (M1, no LLM)

Deterministic, zero-dependency semantic space: PPMI random indexing (hyperdimensional computing)
built offline, read by a pure-JS scorer. It measures **reply-to-context coherence** — the
"weird vs unexpected" gate — and never generates text.

| Layer | File |
| --- | --- |
| Builder (offline, stdlib python) | `tools/build-vsa-index.py` -> `build/vsa.sqlite` (`vsa_meta`, `token_ri`, `wire_vsa`, `entity_vsa`) |
| Runtime (ESM, `node:sqlite`) | `src/vsa/hdc.mjs` (PRNG, basis, int8 cosine, SimHash), `src/vsa/index.mjs` (`VsaIndex`) |
| Policy as DATA | `schemas/w.s2a.eval-metrics.schema.sop` + `knowledge/rules/eval/metrics-coherence.sop` |
| Scorer | `eval/metrics/coherence.mjs` -> `{ coh, intrusion, weird, flags }` |
| Acceptance | `test/vsa-coherence.test.mjs` on the committed 41-wire fixture `test/fixtures/vsa-tiny.sqlite` |

## Determinism

Every random choice flows from the seed string `sop-stars-v1`: `splitmix64` keyed by
`sha256("<seed>:ri:<key>")` first 8 bytes, so basis vectors are **bit-exact** across Python and JS
(no floats in generation: entry `i` is non-zero when the low byte of the i-th draw is `< 26`, sign =
bit 8). Vectors are L2-normalized and quantized to Int8 (round half away from zero, scale 127);
`cosineInt8` is an integer dot product over exact integer norms. Corpus text is joined in a fixed
attribute order (an ordered tuple, never a set, so `PYTHONHASHSEED` cannot leak in), tokens/wires are
written in sorted order: same corpora + seed => identical table contents (`built_at` excepted).

## Score

```
contextVec = l2( w_user*user + w_targets*targets + w_qud*qud + w_frame*intent_frame(q_kind) + w_findings*findings )
replyVec   = l2( reply content tokens )
cos        = cosineInt8(contextVec, replyVec)
norm       = clamp((cos - alien_cos) / (coh_full_cos - alien_cos), 0, 1)   ->  coh = 10 * norm
intrusion  = share of distinct reply content tokens with no corpus vector, or cos(token, context) < intrusion_floor
```

Short replies (`<= short_reply_floor` content tokens) are lifted to `short_reply_min_coh` and their
intrusion share is damped, so `No.` is never punished for brevity. Flags: `WEIRD`
(`norm < weird_coh_max`), `INTRUSION` (`intrusion > intrusion_cap`), `VOICE` (a dataset-voice
`eval.penalty` cue appears in the reply), `SHORT-OK`.

## Degradation and known limits

Missing index / `node:sqlite` / empty context or reply => `{ coh: null, intrusion: null, weird: null }`;
null means "metric unavailable", never "0". A token outside the corpus falls back to its basis vector,
so an out-of-vocabulary turn still yields a number (noisier). Retrieved findings are part of the
context, so a *wrong* retrieved shard can raise `coh` for the reply it produced; for that case rely on
`intrusion` (the werewolf reply keeps `intrusion > 0.84` even when an unrelated finding is supplied).

Rebuild: `python3 tools/build-vsa-index.py --out build/vsa.sqlite` (about 30 s, ~32 MB: 17,269 tokens /
42,456 wires / 13,154 entities over 13,477 Dolly + 4,906 knowledge + 40,020 SKW documents).
Fixture: `bash test/fixtures/build-vsa-tiny.sh`. Inspect scores: `node tools/peek-vsa.mjs`.
