#!/usr/bin/env bash
# Rebuild the tiny deterministic VSA fixture used by test/vsa-coherence.test.mjs.
#
# The fixture is a COMMITTED sqlite file: node tests never shell out to python, they just load
# test/fixtures/vsa-tiny.sqlite. Re-run this script (from the repo root) only when
# test/fixtures/vsa-tiny-corpus/ changes, and commit the regenerated pair:
#   test/fixtures/vsa-tiny.sqlite            the tiny index (a few dozen wires)
#   test/fixtures/vsa-tiny-agreement.json    basis vectors + PPMI context weights, so the JS test
#                                            can prove python/JS vector agreement
#
# --min-freq 1        keep every corpus token (a tiny corpus has no room for the >= 3 cut)
# --context-discount 1  keep every co-occurrence (no log(k) context discount on a tiny corpus)
# --skw ''            no external sop-knowledge-worlds shards
# --dolly ''          no Dolly corpus: the fixture must stay tiny and independent
#
# Determinism: same corpus + seed => byte-identical table contents (vsa_meta.built_at excepted).
set -euo pipefail
cd "$(dirname "$0")/../.."
python3 tools/build-vsa-index.py \
  --knowledge test/fixtures/vsa-tiny-corpus \
  --dolly '' \
  --skw '' \
  --dim 256 \
  --seed sop-stars-v1 \
  --min-freq 1 \
  --context-discount 1 \
  --out test/fixtures/vsa-tiny.sqlite \
  --dump-probe test/fixtures/vsa-tiny-agreement.json
