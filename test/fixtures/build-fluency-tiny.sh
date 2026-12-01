#!/usr/bin/env bash
# Build the tiny deterministic fluency-LM fixture used by test/fluency-metrics.test.mjs.
#
# The corpus is generated (not committed) so the fixture stays small: a handful of natural
# reply sentences, short dialogue replies and two longer passages, each repeated a fixed number
# of times so token counts clear the policy's `rare_fold_count` and the trigram counts are >= 1.
# Everything is deterministic (fixed sentence list, fixed repetition count, sorted iteration in
# the trainer); the trainer writes `lm_meta.built_at`, the only non-deterministic value.
#
# Rebuild with:  bash test/fixtures/build-fluency-tiny.sh
set -euo pipefail
cd "$(dirname "$0")/../.."

python3 - <<'PY'
import json
SENTS = [
    # short dialogue replies (train the short-reply LM; <= 12 tokens)
    "No.",
    "Yes.",
    "I agree.",
    "No, that is not correct.",
    "2 - Mars has 2 moons.",
    "1 + 1 equals 2.",
    "Yes, penguins are birds.",
    # natural factual sentences (the medium band)
    "A moon is a natural satellite that orbits a planet.",
    "Mars has two small moons named Phobos and Deimos.",
    "Penguins are birds that cannot fly but can swim.",
    "The cat sat on the mat and looked at the moon.",
    "Saturn is known for its bright rings of ice and dust.",
    "The sun is the star at the centre of our solar system.",
    "Water boils at one hundred degrees celsius at sea level.",
    "No - even though penguin is a bird, penguin cannot fly (penguin can swim).",
    "The museum was founded in 1889 and holds a large collection of modern art.",
    # long passages (the 25+ token length bucket)
    "What happens if a person sees the full moon, they may turn into a werewolf. A common misconception is that a werewolf comes out during a full moon.",
    "Pokemon Go is an augmented reality mobile game that players use to catch Pokemon in the real world. It was released in 2016 and became very popular around the world.",
    "The Mona Lisa is a half-length portrait painting by the Italian artist Leonardo da Vinci. It hangs in the Louvre museum in Paris and is one of the most visited paintings in the world.",
    "Mount Everest is the highest mountain above sea level on Earth. Many climbers travel to Nepal each year to reach the summit, but the weather is dangerous and the air is thin.",
]
rows = []
for rep in range(80):
    for idx, sent in enumerate(SENTS):
        rows.append({"instruction": "fixture question %d %d" % (rep, idx), "response": sent,
                     "category": "open_qa"})
with open('test/fixtures/fluency-tiny-corpus.jsonl', 'w', encoding='utf-8') as fh:
    for row in rows:
        fh.write(json.dumps(row, ensure_ascii=False) + "\n")
print("wrote test/fixtures/fluency-tiny-corpus.jsonl (%d replies)" % len(rows))
PY

python3 tools/build-ngram-lm.py \
  --dolly test/fixtures/fluency-tiny-corpus.jsonl \
  --knowledge "" \
  --skw "" \
  --out test/fixtures/fluency-lm-tiny.sqlite \
  --order 3 \
  --vocab 2000 \
  --heldout-pct 0 \
  --seed sop-stars-v1

echo "fixture written: test/fixtures/fluency-lm-tiny.sqlite"
