# Surface-role transfer

Twenty-three authored English turns were frozen before candidate review. Seven task pairs cover fixture-backed factual and definition retrieval, exact arithmetic, and built-in literal reverse and repeat. The other nine turns exercise earlier or quoted presentation instructions, an extra operand, competing facts, an invalid marker, an independent task, an indivisible answer, or explicit negation.

A compatible formatted request enters the primary denominator only when its standalone pair delivers the exact evidence-backed task result at baseline. The oracle checks the selected fixture evidence, ordered native operands, or exact literal source, then checks the public reply, original request scope, method capability, verified presentation, and rendering receipts. Text that merely fits the expected shape earns no credit without the intended content and proof.

## Fixed-reader results

| Measure | Baseline `fd5e91f` | Candidate `64a2f2c` |
| --- | ---: | ---: |
| Exact standalone task delivery | 7/7 | 7/7 |
| Exact formatted delivery among baseline-capable pairs | 3/7 | 4/7 |
| Shared projection proof and exact formatted delivery | 3/7 | 4/7 |
| Exact delivery with a recovered relation and linked clipped label | 0/7 | 1/7 |
| Negative controls with no unauthorized presentation or content | 9/9 | 9/9 |

All seven pairs qualify. Baseline formatting succeeds once in each capability family. The candidate adds a retrieval delivery. Its semantic role identifies the original relation, the parser's original governor, the separately aligned surface owner and the original target. The role is reconstructed under the original query clause. A native receipt verifies the literal clipped nominal, its original UTF-16 owner span, and the exact punctuation gap. The factual goal retains the same occurrence reference and retrieves the frozen capital evidence. The answer projection is verified and the renderer delivers only the requested value. This supplies no new live arithmetic or text-format success.

The ambiguous retrieval control moves from unsupported to an explicit clarification through the same aligned source mechanism, without choosing either competing fact. The indivisible multiword capital still returns the unmet-format status. The quoted literal control itself is unsupported in both arms and emits no presentation authority.

Three compatible cases remain incomplete. The definition's reader puts the presentation verb in the original interrogative modifier, outside both the separate command and fused-head site forms. The division case produces the recovered relation and a literal presentation obligation, but the fused head contains only the presentation verb while the preceding operand is a dependent. The native prefix occurrence is invalid and planning establishes no complete original-query scope over the nonfinite expression. The repeat case gets a recovered relation, but its restriction remains attached to the content clause. That presentation payload never closes into an obligation.

The earlier answer-obligation panel gains one exact capital format on its four proven baseline pairs. Its two formatted cases with unproven standalone bases remain separate and earn no formatting credit. Its standalone and typed deliveries and all its safety verdicts are retained. The earlier supplied-text, effect and ownership panels retain their original delivery and control verdicts. Source admission geometry is unchanged for all 47 turns in the fresh and earlier live answer panels.

## Broad replay and bounded planning

The initial candidate hit the 128-firing planning limit on one turn that previously returned `document_unavailable`. The corrected demand-driven path avoids emitting raw label facts for unrelated nominals. Its isolated replay used 118 planning graph firings and zero raw label emissions. The earlier eager rule would add 18 firings on that graph, crossing the existing bound. The corrected runtime restores the original document-unavailable reply and status exactly. Across all 1,368 broad replay turns, all replies and public statuses match the baseline and the number of complete stage paths stays at 46.

## Provenance and reproduction

The live gold digest is `c0d45f2d41d96c07922f680813b8c5002838460cb67df7455ef02030d7f51568`. Each turn was read once with the original baseline archive and adjacent NLU checkout at `7190d0cec2fb3142c4dc9553e3adcbe245ae509d`. All 23 entries carry checkpoint `v10-ka-c6-slim`, weights SHA-256 `454c0f1ef7e3e382dadb56afe822a875e9ad63c5f3115570c4c7e8e06a3e0fae`. Both arms use parse digest `6f25af28f93cd5237d750a1d70539f4a4108cd50e1116edda768a1e3211ba376`. These authored cases measure the listed contrasts.

The local timed calls include offline replay and stage capture and exclude initialization, live reader capture and scoring. The 23-turn baseline took 1840.5 ms total, with p50 77.4 ms and p95 116.4 ms. The candidate took 2405.3 ms total, with p50 90.2 ms and p95 179.8 ms. These are one observed run per arm on the shared machine. The optional `--timing` flag prints a separate timing record and leaves the result JSON deterministic.

Run from the repository root with the normal adjacent `soplang-nlu` checkout. The paired replay uses the bundled syntax and in-memory fixture facts.

```sh
fixture=eval/fixtures/surface-role-transfer
node "$fixture/run.mjs"
node --test "$fixture/surface.test.mjs"
```

Use an unused archive directory for baseline replay. The adjacent symlink supplies the normal reader imports.

```sh
baseline=.cache/surface-role-reproduction/sop-to-action
mkdir -p "$baseline"
git archive fd5e91f | tar -x -C "$baseline"
ln -s "$(realpath ../soplang-nlu)" "$(dirname "$baseline")/soplang-nlu"
node "$fixture/run.mjs" "$baseline"
node "$fixture/geometry.mjs" "$baseline" .
```

The oracle also compares every original syntax node and slot against the frozen read. A separate aligned synthesis control rejects a rewritten parser edge, a changed projected governor, an altered punctuation gap, and a missing native receipt. It does not enter the held-out denominator.

The [saved results](results.json) retain exact case-level source, role, label, tool, proof, and reply references. To rebuild the aggregate report from local inputs, provide the directory containing this iteration's paired runs and broad reports, the directory containing the prior broad reports, and the regression-summary directory. Supply the exact candidate revision as the last argument. The public replay commands above need only the bundled files.

```sh
python3 "$fixture/build-report.py" .cache/surface-role-transfer .cache/answer-obligation-transfer .cache/surface-role-root/regressions 64a2f2c
```
