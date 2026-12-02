# Legality at the lookup-lowering boundary

This experiment asks whether a target-specific check can reject well-typed lookup invocations that would change a plan's meaning. It works on the frozen `plan_to_tool` circuits. The experiment does not change the production lowering program.

The runner executes each existing source fixture through the production stage and captures its input graph and newly written invocations. The manifest declares which cases are legal before the checker runs. Mutations change a specific relationship while retaining valid wire types and references. The disjoint group uses different existing fixture IDs, including multiple independent lookups, mixed operations, an empty plan, and additional previously present evidence.

Run from the repository root.

```sh
node eval/fixtures/lowering-legality/run.mjs
node --test eval/fixtures/lowering-legality/run.test.mjs
```

## Criteria

The baseline applies the stage's declared output types and validates the candidate circuit against the production schema. It checks required fields, cardinality, value kinds and bounds, and the types of referenced wires. A lookup must point to a plan step. Both lookup invocations use that reference type, so a graph lookup can still point to an indexed-lookup step.

The original stage-fixture oracle is separate. It checks the number, types and expected fields of the invocations and matches their reference bindings. Every original fixture passed that oracle before any mutation. The measured baseline is the production boundary schema check. The experiment does not treat the fixture oracle as a production guard or score it on the mutations.

The legality pass adds three checks in SOP and runs them through the normal stage executor and graph matcher.

1. A source lookup step must retain its goal and operand. A direct lookup matches the goal label and relation. A pair matches its left and right labels and, for graph comparisons, its criterion. A bounded description matches its subject and output bound.
2. The lookup method must agree with the step's operation, limit and applicable retrieval fields. A graph lookup also matches the declared graph predicate and subject namespace.
3. Every eligible source step requires exactly one newly written invocation of the appropriate kind, and every candidate target must have an eligible source. Previous wires can supply context and evidence. The verifier only counts invocations in the candidate output projection.

The test labels describe this lookup-only sub-boundary. Other plan operations may already exist in the input. A different experiment would need to declare the rules for their legitimate lowerings. This pass covers direct and paired lookup and exact bounded descriptions. It does not assess article or lexical alternatives, retrieval quality, or general translation correctness.

## Results

| Group | Legal | Illegal | Schema false accepts | Schema false rejects | Legality false accepts | Legality false rejects |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Development fixtures | 4 | 0 | 0 | 0 | 0 | 0 |
| Mutations | 0 | 12 | 12 | 0 | 0 | 0 |
| Disjoint fixtures | 6 | 1 | 1 | 0 | 0 | 0 |
| Total | 10 | 13 | 13 | 0 | 0 | 0 |

Moving a valid invocation into the prior context left a missing-activation witness. Keeping a prior invocation alongside the actual new target remained legal. Reusing the right operand for both outputs yielded separate missing-left and duplicate-right witnesses. Wrong label, relation, criterion, lookup kind, limit, predicate and bound mutations remained schema-valid.

## Reuse

A lowering strategy can use the same pattern at another boundary. Declare the eligible source witnesses and the production output projection, establish what makes one target legal for one source, then check coverage and uniqueness after the rewrite. A missing activation identifies the source that still needs a target. A duplicate identifies a rewrite to inspect or discard. An unproved target requires checking which source or method witness failed. The output retains those addresses for diagnosis. This finite fixture set measures discrimination on the declared rules and mutations. It provides no coverage estimate for arbitrary programs. The legality pass runs only in the evaluator. On one local run Node reported about 0.46 seconds for the full test, including fixture execution, loading and both checks. This measurement does not isolate verifier cost.

## Frozen conversation shadow check

The shadow runner applies the same verifier to production stage inputs and outputs captured during the 69 original WildChat information requests. It uses the committed BrainVSS syntax snapshot and the installed SQLite pack, with no live parsing, model call, rule change, or intervention in the conversation. The fixture selection and snapshot digests bind the replay to the original panel.

```sh
node eval/fixtures/lowering-legality/shadow.mjs --pack knowledge/data/browser.sqlite
```

The syntax snapshot SHA-256 is `c72e91d8e7cd3d0da58ebca87923521e9f4540ea1ad15ba0fc25bff9db15e129`. The SQLite SHA-256 is `1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84`.

| Shadow classification | Turns |
| --- | ---: |
| In contract and verified | 9 |
| In contract and rejected | 0 |
| Outside the verifier's contract | 6 |
| No observed lookup lowering | 54 |
| Total | 69 |

The nine verified lowerings produced one found result and eight source misses. No lookup step or invocation was observed on the 54 unobserved turns. Those empty stages contribute no verification credit.

The six outside-contract turns used dual exact/alternative lookups. There were three definite-title choices, one indefinite noun-kind choice, and two lexical choices. Their exact probes all missed. Two alternates found a source and four missed. The unchanged checker reported violations on all six of these turns because it has no rule for a label-changing alternate. Those raw rejections show a limitation of the experimental contract. They are excluded from the in-contract counts and do not establish errors in the production replies. Across all 15 lookup turns, the production schema accepted all observed lowerings. The 21 invocation results comprised three finds and 18 misses.

This shadow check has no independent verdicts for every conversation. It measures where the fixed rules apply and how they behave on those observed lowerings. Source retrieval success, answer quality, and legality on unsupported forms remain separate.
