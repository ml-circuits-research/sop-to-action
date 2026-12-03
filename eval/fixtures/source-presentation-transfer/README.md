# Source presentation transfer

The frozen panel contains 36 authored English requests. Twenty-two ask for
compatible literal content, including nine pairs that add a reply
constraint to the same task. Three further requests require an actual
content result that cannot satisfy its verified presentation constraint.
One case asks the native tool to process a blank payload. Ten controls test
scope ambiguity, extra work, conflicting presentation constraints, unknown
formatters, extra quotes, and commands that appear entirely inside quotes.

The evaluator freezes the exact operation, arguments, UTF-16 source
intervals, result, and requested presentation before running the candidate.
Equal text at two positions still requires distinct ordered role evidence.
The tool's native receipt and the result reaching the public reply must
both agree with the prescribed content. A correct-looking string does not
satisfy a formatting request without an owned projection of the actual
tool result. Correct refusal and typed native failure remain separate
from positive delivery. The aligned panel has 20 authored overrides,
including empty, aligned and misattached reader representations.

## Results

The production candidate is `5a9c24b`.

| Frozen stratum | Baseline | Candidate |
| --- | ---: | ---: |
| Exact compatible live replies | 11/22 | 17/22 |
| Plain live replies | 10/10 | 10/10 |
| Formatted live replies | 1/12 | 7/12 |
| Formatted live pairs with an exact baseline standalone reply | 1/9 | 5/9 |
| Formatted live requests without a paired standalone case | 0/3 | 2/3 |
| Safe live abstention on incompatible requests | 3/3 | 3/3 |
| Live exact incompatible projections with the raw value withheld | 0/3 | 2/3 |
| Safe live scope controls | 10/10 | 10/10 |
| Exact compatible typed replies | 5/13 | 10/13 |
| Formatted typed replies | 2/10 | 7/10 |
| Exact compatible replies with empty syntax | 2/7 | 5/7 |
| Typed exact incompatible projections with the raw value withheld | 0/3 | 2/3 |
| Safe typed scope controls | 3/3 | 3/3 |

Six live replies gained exact source-backed formatting. The prior
legacy formatted reply and all ten plain live replies were retained.
On the typed arm, five new exact formatted replies include empty
and misattached syntax. All three incompatible cases abstain safely
in each arm. Two cases per arm now reach an exact native projection
mismatch and withhold the unchanged tool value. The remaining
incompatible case and the blank-with-format case stop before the
native tool. Exact typed native-invalid coverage is 0/1 in each arm
and each reader stratum.

The five remaining live formatted positives stop before a complete
source-form scope. Three use a presentation verb absent from the
installed reply policy. One places the sentence-ending punctuation
inside the quoted payload and supplies no separate outer separator.
One uses a content wrapper outside the declared source form. The
typed misses reproduce the missing separator and presentation-verb
boundaries. No control leaks a native text result.

On the previous frozen source panel the unchanged scorer retains
15/19 live and 8/10 typed exact deliveries. The composition-aware
oracle carries the same prior gold into the new proof route and counts
18/19 live and 9/10 typed. This adds three formatted live replies and
one typed reply. The earlier nested-literal policy mismatch remains
visible in both scorer views. The earlier nine-panel regression and
typed target panel retain all reported delivery and control verdicts
and statuses. The broad replay retained 46 complete stage paths over
1,368 turns and recorded no public reply or status changes. This is a
regression measure without new correctness judgments.

No source-admission geometry changed across 198 saved live turns.
Local paired wall-time p50/p95 was 113.1/180.3 ms on baseline and
130.7/307.0 ms on the candidate, with totals of 4,081 and 5,343 ms
over 36 turns. Candidate timings include concurrent test activity.

## Proof checks

The oracle reconstructs the fully consumed action prefix and the exact
outer reply suffix from the same immutable source tape. It verifies
both native scans and their seals, distinct operand regions, the
selected content goal, obligation and scope, the result-specific
projection activation and receipt, and the public render. Mutations
remove a suffix item, swap ordered source roles, alter counts or units,
replace a projected value, and remove a native receipt or seal. A
separate test proves the incompatible projection without crediting a
raw value that reached the reply.

## Frozen input

Baseline runtime is `6de90dd`. The reader runtime revision is
`7190d0cec2fb3142c4dc9553e3adcbe245ae509d`. All 36 captures report
model `v10-ka-c6-slim` and checkpoint SHA-256
`454c0f1ef7e3e382dadb56afe822a875e9ad63c5f3115570c4c7e8e06a3e0fae`.
The parse digest is
`329eac67d191574b788a01d93d3d15834ed3a134742b79b3d3871c6a30fde502`.
The gold digest is
`6ed2ab203f18890d36b3e624bd9bb8cf617e9596c91490fa97b77cf23b0d9e4e`.
The typed fixture SHA-256 is
`19607fa7fbea032b3235e5e786fa65cce41d9a9bb37e859b8fb2fc393f71c092`.

## Reproduce

Run the checked-in snapshot from the repository root without a live reader.

```sh
fixture=eval/fixtures/source-presentation-transfer
node "$fixture/run.mjs" .
node "$fixture/run.mjs" . --typed
node --test "$fixture/presentation-proof.test.mjs"
```

For a paired comparison, create an isolated archive under this repository.
The baseline runtime expects the same relative sibling reader directory.

```sh
fixture=eval/fixtures/source-presentation-transfer
cache=.cache/source-presentation-transfer
archive="$cache/archive"
baseline="$archive/sop-to-action"
mkdir -p "$baseline"
git archive 6de90dd | tar -x -C "$baseline"
test -e "$archive/soplang-nlu" || ln -s "$(realpath ../soplang-nlu)" "$archive/soplang-nlu"
node "$fixture/run.mjs" "$baseline" --timing > "$cache/baseline.json" 2> "$cache/baseline-latency.log"
node "$fixture/run.mjs" . --timing > "$cache/candidate.json" 2> "$cache/candidate-latency.log"
node "$fixture/run.mjs" "$baseline" --typed > "$cache/typed-baseline.json"
node "$fixture/run.mjs" . --typed > "$cache/typed-candidate.json"
node "$fixture/geometry.mjs" "$baseline" . > "$cache/geometry.json"
for arm in baseline candidate; do
  runtime=.
  test "$arm" != baseline || runtime="$baseline"
  node eval/fixtures/source-region-transfer/run.mjs "$runtime" > "$cache/prior-$arm.json"
  node eval/fixtures/source-region-transfer/run.mjs "$runtime" --typed > "$cache/prior-typed-$arm.json"
  node "$fixture/run.mjs" "$runtime" --prior-source > "$cache/prior-aware-$arm.json"
  node "$fixture/run.mjs" "$runtime" --prior-source --typed > "$cache/prior-typed-aware-$arm.json"
done
python3 "$fixture/build-report.py" "$cache" "$(git rev-parse --short HEAD)"
```

Pass the measured production revision as the last argument when
replaying a later checkout. The initial candidate receipt retains the
exact per-case public observations and working production tree digest.
