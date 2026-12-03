# Quoted literal ownership transfer

The independent panel freezes 30 short English turns. Ten count requests
cover quoted words that can look like relation markers, operators, and
modifiers. Ten unary repeat and reverse requests cover linked nominals,
negation, task words, punctuation, and Unicode or exact whitespace. Ten
controls put competing roles or constraints outside the quoted payload,
remove its ownership, or corrupt the quote boundary. Four positive pairs
add formatting to the same task. They keep separate denominators for
baseline-proven and unproven plain requests.

The annotation records each exact operation, payload and needle where
applicable, the original UTF-16 intervals, and the exact expected result.
The runner checks the unchanged reader syntax, selected owner and goal,
step, native invocation, tool result and receipt, and the rendered public
reply. A valid formatting request also requires its own proven projection of
that specific result. Standalone requests also require the result to reach the reply without
an unsolicited projection. Displaying an identical string without the operation
and source chain does not score. The separate aligned typed panel uses
fourteen authored grammars, eight positive and six negative, to reduce
reader variation. The panels share intent labels and have separate
outcomes.

## Results

The production candidate is `c394ff5`.

| Frozen stratum | Baseline | Candidate |
| --- | ---: | ---: |
| All exact live positive deliveries | 7/20 | 5/20 |
| Literal count | 0/10 | 0/10 |
| Unary repeat or reverse | 7/10 | 5/10 |
| Proven baseline format pairs | 0/2 | 0/2 |
| Unproven baseline format pairs | 0/2 | 0/2 |
| Safe live controls | 10/10 | 10/10 |
| All exact typed positive deliveries | 3/8 | 1/8 |
| Safe typed controls | 6/6 | 6/6 |

The candidate produced no new correct replies on the fresh panel. The live
losses were `repeat-command` and `repeat-conjunction`. The former had a
receipt-backed layout and a sealed payload, and its original clause remained
an unresolved literal node. The latter never produced an original role
binding. The typed losses were `repeat-command` and `repeat-format-data`.
Both stopped at action-role binding when the independent parser fixture
contained another apparent imperative action inside the quoted data.

Eight of the 15 missed live positives stopped before role evidence, two
before a complete shape, two before a verified physical layout, and three
had explicit literal residuals after verifying a layout. All 15 had
available reader results. None reached native text execution. The five
retained live replies and the retained typed reply carry the full new
literal proof.

The prior action panel recovered `quoted-instruction-payload` with its
exact count and a full literal proof. The previous arithmetic formatting
case `subtract-format` kept its public result and status. Its original
proof oracle expects native layout receipts to contain only the layout and
ports, while the revised runtime also emits anchored source snapshots.
[The results](results.json) retain that original oracle verdict
separately. A second replay
uses the same previous gold and checks the revised snapshots against both
verifier runs and the exact original owner fields. It verifies the
arithmetic formatting delivery and retains all earlier audited positives.
The broad 1,368-turn replay preserved all 46 complete paths and every
public reply and status.
Admission geometry was identical across all 130 saved live turns.

The ownership scorer compares both native layout runs, both exact anchor
snapshot inventories, the sealed full turn, original ordered field values,
raw UTF-16 intervals, and the exact tool role order. It checks claimed
complete fields, their lexical witnesses, related original nodes and edges,
and closed ownership before crediting the selected goal. Its mutation
checks demonstrate rejection of stale source evidence, changed original
owner values, missing native receipts, and an absent literal-closure wire.
The fixtures preserve all original caller syntax.

Local turn timing was 71.0/119.1 ms p50/p95 on baseline and 116.3/264.7 ms on
candidate, over 30 turns. The candidate timing includes concurrent replay
and test activity. It cannot isolate the cost of the new literal proofs.

## Owned-head stress replay

The synthetic runner builds one original nominal head per word in a quoted
Repeat request, uses aligned syntax, and records wall time, every stage's
graph firings, both native layout statuses and anchor counts, and the exact
public reply. It defaults to eight heads. Each explicit invocation runs one
size, with a matching source and overlay digest in the output.

```sh
node eval/fixtures/literal-owner-transfer/stress.mjs
node eval/fixtures/literal-owner-transfer/stress.mjs --heads 16 --before-seal-order
node eval/fixtures/literal-owner-transfer/stress.mjs --heads 64
```

The optional overlay changes only the in-memory selector order for the one
anchor-seal rule. It moves the layout and receipt membership selectors
before the exact native snapshot selectors. The installed rule files remain
untouched. Runs with the old order near 63 heads can take several minutes,
so the checked-in verification invokes only the smaller overlay samples.

| Owned nominal heads | Before seal reorder (ms) | After seal reorder (ms) |
| ---: | ---: | ---: |
| 1 | 116 | — |
| 4 | 199 | — |
| 8 | 299 | — |
| 16 | 1,189 | 426 |
| 32 | 14,072 | 1,208 |
| 63 | 227,379 | 5,013 |

These historical observations used full traces while tests ran concurrently.
The first four stages' graph-firing totals were unchanged at 16 heads
(`10, 10, 59, 169`), 32 heads (`10, 10, 107, 313`), and 63 heads
(`10, 10, 200, 592`). The supplementary runner reproduced the same firing
totals. It delivered the exact payload for each installed profile through
63 heads and reported both native layout limits, zero anchors, and safe
abstention at 64 heads. Timings are observations for this synthetic
geometry alongside the recorded runtime state. See the
[stress receipts](stress-results.json).

## Frozen input

Baseline runtime is `db93519`. The reader revision is
`7190d0cec2fb3142c4dc9553e3adcbe245ae509d`. Every captured entry records
BrainVSS model `v10-ka-c6-slim` and checkpoint SHA-256
`454c0f1ef7e3e382dadb56afe822a875e9ad63c5f3115570c4c7e8e06a3e0fae`.
The frozen parse digest is
`34d70eb24436991b0bbde51477fdb6cc2ce9e50da0fcd3cb47e36b5de4f55cbd`.
The annotation digest is
`953d90d16d3616e774b644b2f21f2c15199788dab81fed3843aea4d779cb2a6b`.
Typed fixture SHA-256 is
`e8e7f419fd36c0623dc832d7ccfd707d45f93ea4aee7e63cc043b0c8fde5d224`.

## Reproduce

The committed reader snapshot can be replayed offline from the repository root.

```sh
fixture=eval/fixtures/literal-owner-transfer
node "$fixture/run.mjs" .
node "$fixture/run.mjs" . --typed
node --test "$fixture/literal-proof.test.mjs"
```

For a paired comparison, create an isolated archive inside the repository.
The archived runtime uses the same relative layout for its sibling reader.

```sh
fixture=eval/fixtures/literal-owner-transfer
cache=.cache/literal-owner-transfer
archive="$cache/archive"
baseline="$archive/sop-to-action"
mkdir -p "$baseline"
git archive db93519 | tar -x -C "$baseline"
test -e "$archive/soplang-nlu" || ln -s "$(realpath ../soplang-nlu)" "$archive/soplang-nlu"
node "$fixture/run.mjs" "$baseline" --timing > "$cache/baseline.json" 2> "$cache/baseline-latency.log"
node "$fixture/run.mjs" . --timing > "$cache/candidate.json" 2> "$cache/candidate-latency.log"
node "$fixture/run.mjs" "$baseline" --typed > "$cache/typed-baseline.json"
node "$fixture/run.mjs" . --typed > "$cache/typed-candidate.json"
node "$fixture/geometry.mjs" "$baseline" . > "$cache/geometry.json"
node "$fixture/run.mjs" . --prior-action > "$cache/prior-action-literal-candidate.json"
node "$fixture/run.mjs" . --prior-action --typed > "$cache/prior-action-typed-literal-candidate.json"
node eval/fixtures/action-role-transfer/run.mjs . --snapshot-authority > "$cache/prior-action-snapshots-candidate.json"
node eval/fixtures/action-role-transfer/run.mjs . --typed --snapshot-authority > "$cache/prior-action-typed-snapshots-candidate.json"
for arm in baseline candidate; do
  runtime=.
  test "$arm" != baseline || runtime="$baseline"
  node eval/fixtures/action-role-transfer/run.mjs "$runtime" > "$cache/prior-action-$arm.json"
  node eval/fixtures/action-role-transfer/run.mjs "$runtime" --typed > "$cache/prior-action-typed-$arm.json"
  node eval/fixtures/operator-ownership-transfer/run.mjs "$runtime" > "$cache/prior-operator-$arm.json"
  node eval/fixtures/operator-ownership-transfer/run.mjs "$runtime" --typed > "$cache/prior-operator-typed-$arm.json"
  node eval/fixtures/answer-obligation-transfer/run.mjs "$runtime" > "$cache/prior-answer-$arm.json"
  node eval/fixtures/surface-role-transfer/run.mjs "$runtime" > "$cache/prior-surface-$arm.json"
done
python3 "$fixture/build-report.py" "$cache" "$(git rev-parse --short HEAD)"
```

Pass the intended production revision to the report builder on a later
checkout. The timing includes turn execution and excludes reader capture,
runtime initialization, and oracle scoring.

To compare the old graph matcher with the indexed matcher while holding
the current SOP worlds, native operations and inputs fixed, run:

```sh
node eval/fixtures/literal-owner-transfer/index-differential.mjs .cache/literal-owner-transfer/archive/sop-to-action
```

This checks four conversation circuits and their complete scheduler traces
for exact equality. It measures matcher preservation rather than independent
answer correctness. The source-ownership oracle supplies the latter checks.
