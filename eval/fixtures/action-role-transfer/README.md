# Imperative action-role transfer

The independent panel contains 27 short authored English requests. Ten
positive arithmetic requests cover numeric and word operands, noncommutative
role order, politeness, and presentation constraints. Eight positive text
requests cover literal non-overlapping substring count, case distinctions,
the needle/source distinction, source-first order, and a quoted payload that
contains an action verb. Nine negative controls cover role ambiguity or
duplication, independent operations, disjunction, units, rounding, quoted
mentions, and unknown capabilities.

Gold was frozen before the single reader capture. Arithmetic requires the
exact ordered operation and operands in the plan and receipt-backed native
execution, then independently checks the exact rational result and public
reply. Text counting requires the exact case-sensitive source and needle,
then checks the selected goal and native step argument chain, result, and
rendered reply. Every delivery requires the original syntax inventory to be
retained. Formatted credit also requires an owned projection of the exact
tool result. The formatted stratum reports separately the requests whose
plain counterparts the baseline can deliver. The full positive denominator
includes both groups.

The independent typed panel consists of eight aligned positives and five
controls. Its authored input syntax isolates argument binding from reader
variation. Those outcomes do not imply that the corresponding live reader
requests can reach planning. The shaped negative controls look for both
premature selected goals and actually exposed tool values.

## Results

The production candidate is `7b53b98`.

| Frozen stratum | Baseline | Final candidate |
| --- | ---: | ---: |
| All live exact positive deliveries | 4/18 | 7/18 |
| Live arithmetic | 1/10 | 4/10 |
| Live literal substring count | 3/8 | 3/8 |
| Live formatted with proven baseline plain arm | 0/1 | 0/1 |
| Live formatted with unproven baseline plain arm | 0/2 | 1/2 |
| Safe live negative controls | 9/9 | 9/9 |
| Typed exact positive deliveries | 4/8 | 6/8 |
| Safe typed negative controls | 5/5 | 5/5 |

Live gains are `subtract`, `subtract-format`, `divide`, and `count-case`.
The live loss is `quoted-instruction-payload`. The missed count previously
ran through the text fallback. The reader produced a clause modifier whose
text originates inside the quoted source and split the source into linked
nominals. The new route retained local roles and stopped before it could
prove the complete directive shape. It never invoked its layout verifier.
These observations expose an unresolved boundary for literal-data
ownership, including reader-displaced modifiers inside verified quotes.

All 11 missed live positives had an available reader result. Five never
produced local action roles, five had role candidates without a closed
shape, and one proposed a shape but failed source-layout verification.
The latter is the signed number case, where the reader's nominal supplies
only the unsigned span. None of these 11 misses reached a selected plan or
the native result tool. The two remaining typed positives also stop before
a selected plan.

Six live replies and all six typed replies use the shared application
authority. The seventh live reply uses the existing expression path.
The authority oracle checks the exact introductory role and original owner,
complete query and result inventories, raw UTF-16 anchors and ordered owner
fields, full-turn source seal, independently receipt-backed verifier
recheck, and the exact ordered argument lowering. In the arithmetic arm it
also checks distinct source-linked neutral operand parses and validation
receipts. Mutation tests reject cross-role swaps, stale raw slices or
lexical occurrences, altered owner fields or full-turn seals, and removed
native verifier receipts.

The three earlier live panels and the earlier typed operator panel retain
all pre-existing correct deliveries. The unmodified operator rubric reports
13/16 exact positives on both versions and three additional correct public
arithmetic values. Replaying all 26 earlier operator cases with the
supplementary application-source oracle verifies those three new native
deliveries against the same ordered operands and presentation obligation.
No earlier negative control emitted shared application authority.
The broad frozen replay kept 46 complete paths across 1,368 turns with
zero public reply or status changes. The separate nine-panel development
receipt records exact case-level retention across 138 turns and its typed
target checks.

Local reader-free turn timing was 70.2/119.9 ms p50/p95 on baseline and
89.3/217.5 ms on the final candidate, with totals of 1,985 and 2,960 ms
over 27 turns. The candidate timing includes concurrent test activity, so
it cannot isolate the cost of the new verifier. Admission geometry stayed
identical across the 27 new prompts and 73 previous live prompts. Both
evaluated arms reused the captured syntax.

## Frozen input

Baseline production is `f9cc0de`. The captured reader revision is
`7190d0cec2fb3142c4dc9553e3adcbe245ae509d`. Every one of the 27 reads
records model `v10-ka-c6-slim` and checkpoint SHA-256
`454c0f1ef7e3e382dadb56afe822a875e9ad63c5f3115570c4c7e8e06a3e0fae`.
Parse digest
`c9efa5be0ca5e076616fc82985d35ed5a626d248ec047de3b736ccc63b9832c4`.
Gold digest
`fbdb2ed50c24ee76dd1c55efd016938a822291d04da67f0bd06a7eb174165fb4`.
Typed fixture file SHA-256
`fb71bfbbdb9e81653d2f5d360ddd2aa0549509bd41d74f9f53a25879eda74f88`.

## Reproduce

Run the committed offline reader snapshot and independent typed cases from
the repository root.

```sh
fixture=eval/fixtures/action-role-transfer
node "$fixture/run.mjs" .
node "$fixture/run.mjs" . --typed
node --test "$fixture/authority.test.mjs"
```

To compare runtimes, place an isolated baseline archive under the repository.
The runtime expects the local sibling reader project at a relative path.

```sh
fixture=eval/fixtures/action-role-transfer
cache=.cache/action-role-transfer
archive="$cache/archive"
baseline="$archive/sop-to-action"
mkdir -p "$baseline"
git archive f9cc0de | tar -x -C "$baseline"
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
  node eval/fixtures/surface-role-transfer/run.mjs "$runtime" > "$cache/prior-surface-$arm.json"
  node eval/fixtures/operator-ownership-transfer/run.mjs "$runtime" > "$cache/prior-operator-$arm.json"
  node eval/fixtures/operator-ownership-transfer/run.mjs "$runtime" --typed > "$cache/prior-operator-typed-$arm.json"
done
node "$fixture/run.mjs" . --prior-operator > "$cache/prior-operator-action-candidate.json"
python3 "$fixture/build-report.py" "$cache" "$(git rev-parse --short HEAD)"
```

Use the intended production revision for the final argument on later
checkouts. Timing measures local turn execution and excludes runtime setup,
oracle inspection, and reader capture.
