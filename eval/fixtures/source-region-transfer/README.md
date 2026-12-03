# Source-region transfer

The independent panel freezes 32 short English requests. Nineteen
positives cover repeat, reverse, and literal substring count. Four of those
requests share their task with an unformatted counterpart. Four other
requests exercise a blank native input contract. Nine controls test
outside conditions, unrelated operations, competing argument structure,
unknown presentation, invalid quotes, and a supplied-text envelope.

Gold includes the exact source, needle where applicable, declared operation,
UTF-16 code-unit offsets, literal output and projection when requested.
Matching source and needle strings still require the two distinct original
positions. Positives and typed native failures have separate denominators.
Native failures require the exact unchanged tool arguments, the explicit
failure status and absence of a value. Abstention at an earlier boundary
remains visible as a distinct outcome. No natural-language model judges
the answers.

Sixteen authored reader overrides include repeated requests with empty,
aligned or misattached syntax. Both positive delivery and safe refusal are
measured through the normal session pipeline. The original syntax circuit
must remain unchanged. The source-form route may run with empty syntax.

## Results

The production source candidate is `e2a23b9`.

| Frozen stratum | Baseline | Candidate |
| --- | ---: | ---: |
| All exact live positive replies | 5/19 | 15/19 |
| Live count | 1/8 | 6/8 |
| Live repeat or reverse | 4/11 | 9/11 |
| Live formatting with a baseline-proven plain request | 0/1 | 0/1 |
| Live formatting with an unproven baseline plain request | 0/3 | 0/3 |
| Live precise native-invalid outcomes | 0/4 | 4/4 |
| Live controls satisfying the frozen abstention oracle | 9/9 | 8/9 |
| All exact typed positive replies | 2/10 | 8/10 |
| Exact positive replies with empty syntax | 0/5 | 3/5 |
| Typed precise native-invalid outcomes | 0/2 | 2/2 |
| Typed controls satisfying the frozen abstention oracle | 4/4 | 3/4 |

All 15 live unformatted positives delivered exactly. Thirteen use the
independently verified source-form route and two retain a legacy path.
All eight typed successes carry the complete source proof. The four
live and two typed positive misses are the presentation variants. They
have valid physical source tape and stop before source-form authority,
consistent with the current uncomposed formatting suffix. Blank payloads
and the empty needle reach the native tool unchanged and return its
explicit invalid status. A single-space needle remains a valid literal.

The nested-quote control differs from its frozen expectation in both
arms. The configured scanner accepts balanced distinct nested delimiters
inside the enclosing quote and the selected unary command repeats the
exact outer payload. No inner command executes. The result keeps this
policy mismatch on the control denominator. The supplied-text live control
is quarantined by the existing envelope admission policy and verifies safe
abstention for that route. It contributes no evidence of scanner exclusion
for a successfully admitted passage.

## Source and prior-panel auditing

The proof oracle reconstructs the complete original UTF-16 item tape from
items and whitespace gaps, checks receipts and the original syntax-owner
inventory, matches the declared slot sequence and role map, and rechecks
the full tape against both native executions and the original occurrence
seals. The selected goal must retain the audited source application.
The same-value inputs require distinct ordered quote addresses. The focused
oracle tests cover equal-value role swaps, altered intervals and gaps,
missing receipts or seals, and source forms with and without aligned
syntax.

The earlier literal panel improves from 5/20 to 16/20 live and from 1/8
to 7/8 typed, using independent current provenance against the original
gold. The earlier action text subset improves from 4/8 to 6/8 live and
holds at 4/4 typed. These are development replays. The previous rubric is
also recorded unchanged. It can mark correct public replies as unverified
when their selected plan uses source-form authority without a syntax-clause
owner. No previously correct tool delivery is lost in the provenance-aware
view. Admission geometry is unchanged across all 162 saved live requests.
The separate broad regression retained 46 complete stage paths across
1,368 turns, with no changed public status or reply. Those stage paths
carry no additional correctness judgments.

Paired reader-free p50/p95 turn times were 81.4/159.5 ms at baseline and
145.8/319.6 ms on the candidate, with totals of 2,929 and 5,543 ms over
32 turns. Candidate timings include concurrent tests and other replays.
They do not isolate the cost of source analysis.

## Natural-pool eligibility

A separate audit checks eligibility for exact literal operations from the
original prompt alone. It requires a fully consumed Count request with an
optional “occurrences of” wrapper and an explicit “in” separator, a Repeat
request with an optional “after me” wrapper, or Reverse with an optional
“the text” wrapper. It allows leading “please,” ASCII double or paired
curly double quotes containing no nested delimiters, optional terminal
punctuation, and one explicit “only” or “just” result/number suffix. The
audit is independent of installed form rules and does not read any answer.

These forms matched zero of 33,893 WildChat turns and zero of 160 WildBench
turns in the installed manifests. Nine WildChat turns met a broader
operation-head and quote check. The authored panel supplies coverage for
this exact request class. Neither denominator measures production
correctness.

```sh
node eval/fixtures/source-region-transfer/audit-eligibility.mjs
```

## Frozen input

Baseline runtime is `99cc180`. The reader runtime revision is
`7190d0cec2fb3142c4dc9553e3adcbe245ae509d`. All 32 capture entries record
model `v10-ka-c6-slim` and checkpoint SHA-256
`454c0f1ef7e3e382dadb56afe822a875e9ad63c5f3115570c4c7e8e06a3e0fae`.
The frozen parse digest is
`d845c2a30a85e86af983c74fce46d52b1f611cbb9efb70f49223c35314569e0d`.
The gold digest is
`45ebf360da1af937538eff619d7e06f20166e1cf2c0cd3c56a517ecc0ed4bffd`.
The typed fixture SHA-256 is
`6e8d4f232f7435c6dfc7238a4bbd18a91a7b8c4a8b991816e3de3367353c6708`.

## Reproduce

Run the checked-in snapshot offline from the repository root.

```sh
fixture=eval/fixtures/source-region-transfer
node "$fixture/run.mjs" .
node "$fixture/run.mjs" . --typed
node --test "$fixture/source-proof.test.mjs"
```

The paired baseline archive uses the same relative sibling layout as the
main runtime. Neither replay initializes the live BrainVSS reader.

```sh
fixture=eval/fixtures/source-region-transfer
cache=.cache/source-region-transfer
archive="$cache/archive"
baseline="$archive/sop-to-action"
mkdir -p "$baseline"
git archive 99cc180 | tar -x -C "$baseline"
test -e "$archive/soplang-nlu" || ln -s "$(realpath ../soplang-nlu)" "$archive/soplang-nlu"
node "$fixture/run.mjs" "$baseline" --timing > "$cache/baseline.json" 2> "$cache/baseline-latency.log"
node "$fixture/run.mjs" . --timing > "$cache/candidate.json" 2> "$cache/candidate-latency.log"
node "$fixture/run.mjs" "$baseline" --typed > "$cache/typed-baseline.json"
node "$fixture/run.mjs" . --typed > "$cache/typed-candidate.json"
node "$fixture/geometry.mjs" "$baseline" . > "$cache/geometry.json"
for arm in baseline candidate; do
  runtime=.
  test "$arm" != baseline || runtime="$baseline"
  node eval/fixtures/literal-owner-transfer/run.mjs "$runtime" > "$cache/prior-literal-$arm.json"
  node eval/fixtures/literal-owner-transfer/run.mjs "$runtime" --typed > "$cache/prior-literal-typed-$arm.json"
  node eval/fixtures/action-role-transfer/run.mjs "$runtime" --snapshot-authority > "$cache/prior-action-$arm.json"
  node eval/fixtures/action-role-transfer/run.mjs "$runtime" --snapshot-authority --typed > "$cache/prior-action-typed-$arm.json"
  node eval/fixtures/operator-ownership-transfer/run.mjs "$runtime" > "$cache/prior-operator-$arm.json"
  node eval/fixtures/operator-ownership-transfer/run.mjs "$runtime" --typed > "$cache/prior-operator-typed-$arm.json"
  node "$fixture/run.mjs" "$runtime" --prior-literal > "$cache/prior-literal-source-$arm.json"
  node "$fixture/run.mjs" "$runtime" --prior-literal --typed > "$cache/prior-literal-typed-source-$arm.json"
  node "$fixture/run.mjs" "$runtime" --prior-action > "$cache/prior-action-source-$arm.json"
  node "$fixture/run.mjs" "$runtime" --prior-action --typed > "$cache/prior-action-typed-source-$arm.json"
done
python3 "$fixture/build-report.py" "$cache" "$(git rev-parse --short HEAD)"
```

Pass the intended production revision to the report builder when replaying
a later checkout. Timing includes turn execution and excludes runtime setup,
reader capture, and scoring. Live recapture is a separate experiment that
must record the reader model and revision again.
