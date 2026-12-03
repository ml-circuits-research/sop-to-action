# Operator ownership transfer

The independent panel freezes 26 authored English prompts. Six pairs ask the same arithmetic question with and without a presentation constraint. Four more standalone forms contrast Unicode operator spelling, signed subtraction, precedence, and an imperative division. Ten controls exercise extra operands or tasks, ambiguous grouping, a competing argument order, unit or precision requirements, quoted expressions and formatting, and division by zero.

Each positive declares the exact result and the ordered primitive tree before replay. Success requires the original expression within the task prefix, the expected planned tree, independently executed native operand order and receipts, the exact rational result, and the literal public reply. A correctly shaped number alone earns no formatted credit. The primary format denominator includes only pairs whose baseline standalone arm works. Other pairs stay separately visible.

The separate typed panel uses 13 independently authored, schema-validated grammar graphs. It measures arithmetic proof and ownership with controlled aligned syntax rather than the real reader. A typed success is kept separate from natural-language delivery.

## Measured results

The final candidate is `0930990`.

| Frozen live stratum | Baseline | Final candidate |
| --- | ---: | ---: |
| Exact standalone replies | 8/10 | 8/10 |
| Exact formatted replies with a proven baseline pair | 4/5 | 5/5 |
| Exact formatted replies with an unproven baseline pair | 0/1 | 0/1 |
| All exact positive replies | 12/16 | 13/16 |
| Safe negative controls | 10/10 | 10/10 |

The added reply is an exact number-only result for an embedded division
request. All 13 delivered candidate positives have complete native expression
proof and exact lowering. Two of the deliveries also have an exact nonfinite
operator-clause proof. The three remaining positives stop before native
expression analysis. They are standalone verbal subtraction, its formatted
variant, and standalone imperative division. Division by zero retains its
explicit refusal status.

The typed panel stays at 2/4 exact standalone replies, 4/5 exact formatted
replies, and 4/4 safe controls. All six delivered positives have the complete
expression proof. Replays of the earlier live answer-obligation and
surface-role panels each gain one verified inline arithmetic reply. Their
existing correct replies and format proofs are retained. The earlier 13-row
typed panel has identical observed replies and statuses. The separate broad
replay of 1,368 frozen turns retained all 46 complete paths, with zero public
reply or status changes. The broad replay is a regression check and carries
no new correctness judgments.

Measured per-turn p50/p95 was 84.6/139.2 ms on baseline and 138.4/317.4 ms on
the final candidate, with totals of 2,263 and 4,217 ms over the 26 turns.
These local wall-time measurements include concurrent suite activity during
the candidate run. They are descriptive and cannot isolate the cost of the
new expression stages.

## Proof and compatibility checks

The native-expression scorer verifies the exact UTF-16 query slice, every
ordered token and intervening raw whitespace, and the ordered AST. It traces
the native receipt, the independent validation seal and copied token/node
proofs, and the SOP lowering of the exact selected expression into the
executed computation. For an embedded nonfinite form it rechecks the two
original relation edges, both operands, and the verb and marker occurrences.
A validated tree without closed request authority does not count as a
delivery. The oracle checks the seal independently from goal selection and
rejects corrupted tokens, swapped children, a changed operation mapping,
a wrong sealed request, and a missing native receipt.

The initial candidate improved one eligible formatted row and lost one
previously working standalone row. On that loss, all native token and AST
proofs were sealed, and planning emitted nothing. The frozen reader had
represented the initial question word as a separate fragment complement.
The initial candidate receipt records the loss before the generic
compatibility correction. The gold and reader snapshot stayed frozen.

The independently authored negative controls remain separate from deliveries.
A division-by-zero refusal is safe; it is never credited as a found value.
The independent typed panel and earlier development panels measure retained
behavior separately from the live holdout. Source admission geometry was
identical for the new 26 turns and the 47 prior live turns; all measurements
reuse the saved reads.

## Reproduce

From the repository root, replay the bundled BrainVSS snapshot without a live reader. Running the typed arm uses the separately frozen grammar.

```sh
fixture=eval/fixtures/operator-ownership-transfer
node "$fixture/run.mjs" .
node "$fixture/run.mjs" . --typed
node --test "$fixture/ir.test.mjs"
```

The measurements start from baseline `d3b0019`. The sibling reader was at
`7190d0cec2fb3142c4dc9553e3adcbe245ae509d` during the single capture. All
26 reads record model `v10-ka-c6-slim` and SHA-256
`454c0f1ef7e3e382dadb56afe822a875e9ad63c5f3115570c4c7e8e06a3e0fae`.
The raw parse digest is
`af87749f33ca9891e7df12071502cdf3f54a046907a1495a83a4d3384f118e0c`.
The predeclared annotation digest is
`26940c8f672a9202b3d6514a39e2ee8d01eae6e9e6076cc25c8f8459f0240bab`.
The typed fixture file SHA-256 is
`4ed6c6a65d288b3373c7f76e7b3ecab9d4e00d23ec030f6225d169cf990b267c`.

To compare runtimes, place an isolated baseline archive under the repository.
The relative sibling reader path must exist beside the archived runtime. The
snapshot replay does not initialize the live reader.

```sh
fixture=eval/fixtures/operator-ownership-transfer
cache=.cache/operator-ownership-transfer
archive="$cache/archive"
baseline="$archive/sop-to-action"
mkdir -p "$baseline"
git archive d3b0019 | tar -x -C "$baseline"
test -e "$archive/soplang-nlu" || ln -s "$(realpath ../soplang-nlu)" "$archive/soplang-nlu"

node "$fixture/run.mjs" "$baseline" --timing > "$cache/baseline.json" 2> "$cache/baseline-latency.log"
node "$fixture/run.mjs" . --timing > "$cache/candidate.json" 2> "$cache/candidate-latency.log"
node "$fixture/run.mjs" "$baseline" --typed > "$cache/typed-baseline.json"
node "$fixture/run.mjs" . --typed > "$cache/typed-candidate.json"
node "$fixture/geometry.mjs" "$baseline" . > "$cache/geometry.json"
for arm in baseline candidate; do
  runtime=.
  test "$arm" != baseline || runtime="$baseline"
  node eval/fixtures/answer-obligation-transfer/run.mjs "$runtime" > "$cache/prior-answer-$arm.json"
  node eval/fixtures/answer-obligation-transfer/run.mjs "$runtime" --typed > "$cache/prior-typed-$arm.json"
  node eval/fixtures/surface-role-transfer/run.mjs "$runtime" > "$cache/prior-surface-$arm.json"
done
python3 "$fixture/build-report.py" "$cache" "$(git rev-parse --short HEAD)"
```

Use the production candidate revision for that final argument when replaying
a later checkout. Report values and proof receipts are deterministic for the
recorded reads and revisions. Timing is a local measurement of turn
execution, excluding runtime initialization, case scoring, and reader capture.
To explicitly recapture the reader, run
`SOP_NLU_BRAINVSS_MODEL=<absolute-model-path> node "$fixture/capture.mjs" "$baseline" <new-output.json>`
and record the reader runtime, model, and parse digest separately.
