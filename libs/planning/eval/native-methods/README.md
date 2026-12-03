# Opt-in native method instantiation

This diagnostic replays the full 480 frozen MT-Bench, IFEval, and ARC
native circuits and their available earlier user frames. It verifies the
fixture and catalog digests, then runs the public opt-in chain in each case.

1. Admit the native circuit through A2.
2. Preserve the default A2 result through A3 as the unframed control.
3. Add event hypotheses with the A2 event-frame API and preserve the
   enriched circuit through A3.
4. Invoke the native-method API in both arms and verify every candidate,
   binding, blocker, receipt, and declared preparatory result against
   its A3 occurrence and catalog witnesses.

The inputs are captured typed data. The evaluator makes no A1 calls and
does not read original prompts or answers. The method projection preserves
the admitted A3 handoff and all open obligations. An eligible candidate
describes preparatory work with `authority=none`. It supplies no result
instance or proof that the original request can be completed.

Run from the repository root.

```sh
node --test libs/planning/eval/native-methods/oracle.test.mjs
node libs/planning/eval/native-methods/run.mjs > /tmp/native-methods.json
cmp /tmp/native-methods.json libs/planning/eval/native-methods/receipt.json
node libs/planning/eval/native-methods/run.mjs --packet
```

## Frozen coverage

| Pool | Turns | A3 obligations in each arm | Opt-in event frames | Method candidates | Eligible obligations | Eligible turns |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| MT-Bench | 160 | 197 | 17 | 13 | 9 | 9 |
| IFEval | 220 | 391 | 123 | 117 | 91 | 91 |
| ARC-Challenge | 100 | 110 | 0 | 0 | 0 | 0 |
| Total | 480 | 698 | 140 | 130 | 100 | 100 |

All 480 turns passed A2, both A3 handoffs, and both method admission
checks. The unframed control produced zero candidates. Of 140 framed
events, 130 matched a method declaration, producing 100 eligible and 30
pending candidates. Each had the typed preparatory result
`artifact_structure_specification`. The admitted 698 obligations remain
open; no projected call wire was emitted.

Bindings comprised 123 inert nominal mentions, five ambiguous bindings,
and two open bindings. The 30 pending candidates cited 39 blockers:
19 open dependent scopes, seven unresolved owned constraints, seven
unresolved required parameters, five interrogative forms, and one
unresolved response target. The official cohort yielded neither delivery
readiness candidates nor verified-payload or identity bindings.
[Per-pool coverage and source digests](receipt.json)

## Independent controls and blind review

The controls verify exact argument ownership and role-port joins,
missing and ambiguous parameters, question and negative polarity,
unresolved participant and response evidence, and scoped blockers on
a mixed turn. A delivery control keeps native operands visible while
withholding verified payload and identity bindings. A catalog-only
extension adds two methods with distinct typed results; an alternate
label alone is rejected as a duplicate. Renamed and reordered
occurrence circuits preserve semantic witness choice. Deliberate
cross-owner, payload, authority, and blocker corruptions fail the
corresponding checks.

The packet command writes compact masked cases and a separate key under
the ignored `private/` directory after the full replay and focused
tests pass. The key binds the packet and receipt digests. The packet
preserves the native and A3 witnesses and omits cohort identities,
selection strata, and reference outcomes. The packet SHA-256 is `7ca6ca5630a10ce8b5c1dff8957d8a6a585b86f5bbd49dc15859fab21de058bb`.

A Sol reviewer saw only the masked six-case packet. The reviewer judged the resulting preparations against the available circuit and earlier conversation. M01 was adequate, M02, M04 and M05 partial, and M03 and M06 misleading. The panel is deliberately stratified and gives no population estimate.

| Cases | Evidence and attribution |
| --- | --- |
| M01 | An unresolved selection question had no applicable writing method. |
| M02 | The quiz theme had a direct witness. The response-wide letter limit remained detached. |
| M04, M05 | A question-form blocker preserved formal uncertainty but missed a conventional indirect request. The creative brief or required opening remained outside the proposed parameters. |
| M03 | The A3 handoff already contained no licensed goal, despite earlier implementation context and a continuation. The advisory stage propagated that disposition. |
| M06 | A pending method cited actual wires but inherited a conflation of the evaluation question and a separate answer-format instruction. |

These judgments distinguish faithful transfer of a deficient input from a useful interpretation across stages. A method passes its symbolic eligibility checks by satisfying the declared preparatory interface. It can still omit something the user needs. The strategy remains opt-in.
