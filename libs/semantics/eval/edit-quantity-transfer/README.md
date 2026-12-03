# Comparative edit quantity ownership

This frozen circuit-only panel tests the `syntax_to_semantics` boundary in isolation. It derives 28 hand-built input variants from the geometry and slot shapes of saved directive and concision circuits. Its four contexts cover an imperative deictic, a modal request, an explicit text operand, and matching words inside the supplied body. It does not invoke a reader, a downstream phase, or a chat turn.

The panel contains eight comparative word-decrease positives and 20 controls. Controls vary direction, dimension, target ownership, missing input/link/witness, competing scope, altered source bytes or geometry, copied lexical evidence from the body, and negation. The verifier checks exact original source and operation, bound target and quantity relation, comparative direction and unit, declared policy, and four original lexical span references. The controls require no published quantitative constraint.

## Replay

From the repository root:

```sh
node libs/semantics/eval/edit-quantity-transfer/panel.mjs | cmp - libs/semantics/eval/edit-quantity-transfer/panel.json
node libs/semantics/eval/edit-quantity-transfer/run.mjs
node libs/semantics/eval/edit-quantity-transfer/run.mjs "$PWD" "$PWD/libs/semantics/src/strategies/edit-quantity.mjs"
node libs/semantics/eval/edit-quantity-transfer/run.mjs "$PWD" "$PWD/libs/semantics/src/strategies/edit-quantity.mjs" --review
node libs/semantics/eval/edit-quantity-transfer/run.mjs --check-candidate
```

The second command uses the installed reference stage. The third uses the isolated opt-in semantic strategy against the same inputs. An alternate repository checkout can be supplied as the first argument. The subject is a semantic constraint witness, not an edit, an exact quantity budget, or a final answer.

| Stage strategy | Exact positives | Correctly withheld on controls | Errors |
| --- | ---: | ---: | ---: |
| Reference, before the new semantic rule | 0/8 | 20/20 | 0 |
| Opt-in comparative quantity | 8/8 | 20/20 | 0 |

The reference had the original local source-operation witness on all eight positives. [Baseline receipt](baseline.json) · [Candidate receipt](candidate.json)

The [blind review packet](review-packet.json) samples four structurally distinct positives and four controls. It is emitted only when all independent symbolic checks clear. The packet carries Context, Request, and the actual semantic Output with opaque case IDs and catalog / circuit digests. Its judgment is separate from the symbolic measurements above.

## Candidate and review receipt verification

`--check-candidate` runs the narrow opt-in strategy against all 28 inputs and exits unsuccessfully if any symbolic check fails. The verifier reads the actual clause complement and relation endpoints, requires one positive constraint and one source directive, and checks source bytes, ordered same-turn spans, original lexical fields and the bound policy. An explicit strategy path can be supplied to test a different candidate.

The command also validates the archived packet and [Sol review](review-sol.json), including the packet digest, each expected case ID and circuit digest, and each recorded disposition. A changed catalog reports `stale` even if the eight reviewed circuit payloads reproduce exactly. The historical approvals remain attached to their original catalog. The current replay reports 8/8 positives and 20/20 controls. All eight sampled circuits reproduce exactly under a different catalog digest, so the replay carries zero current reviewed cases.
