---
title: Quoted-data ownership and measured limits
---

# Quoted-data ownership and measured limits

The current SOP interpreter can prove that original syntactic fields and connected structures belong to a quoted argument rather than to the action. Counting, repetition and reversal share that mechanism. It restores the earlier quoted-count development case, but the new independent panel loses two previously working repetitions and gains no deliveries. This iteration establishes a reusable proof mechanism; it does not establish better natural-language coverage.

## Geometry, ownership and execution

The native layout verifier accepts an optional `inspect` inventory of original lexical occurrences. It checks their exact turn, source field, occurrence, token positions and raw bytes. Each quoted source value records the inspected occurrences wholly inside that value through `support`. A valid occurrence outside every argument remains available for an SOP residual. Overlapping occurrences from different original fields can be legitimate. Missing words inside the raw quotation do not need invented syntax: the entire value remains opaque data.

The native verifier assigns no grammatical meaning to those occurrences. SOP field policies declare the lexical fields of clauses, nominals, relations and coordinations. For each nonempty original field, the ledger requires a complete set of distinct, valid one-based occurrences. Two copies of occurrence 1 cannot replace a missing occurrence 2.

An owned nominal needs all its lexical fields in the same value. Clauses and coordinations also need their required children there. Markerless relations need compatible endpoints in one value; crossing between arguments or back into the outer action leaves a residual. An empty structural node cannot invent its own ownership.

Recursive ownership uses a monotone SOP child-list fold. A pending node retains its original children. Each proved child in the same literal allows the next pending state with the remaining list; an empty list completes the node. This handles bounded nesting without JavaScript recursion over English grammar or a separate rule for every depth. Cycles cannot invent their first source witness.

`ground.literal_closed` links the field, node and edge evidence after residual checks. A quoted application authority must reference that certificate through `literal_proof` before it can produce a text goal. Original syntax remains in the circuit. `/debug` shows closure and residual evidence; `/debug full` includes the source circuits.

[SOP ledger](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/literal-ownership.sop) · [Schemas](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/semantic/literal-ownership.sop) · [Native layout verifier](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/action-layout.mjs)

## Source custody across stages

The eleven-stage order is unchanged. Semantics schedules the first layout check. Analysis schedules its recheck. Validation compares their results and publishes read-only source proofs. Planning replays those exact proofs and constructs the ownership ledger before authorizing the application.

Both native calls now retain the actual full turn text and exact source-anchor snapshots at execution time. An anchor snapshot contains the complete lexical tuple and ordered original owner-field values. Validation compares the current carried data with both snapshots. Changing bytes after the native calls cannot create a new source proof merely because the occurrence ID is unchanged.

This corrects an earlier gap: copying the current tuple during validation alone did not prove that it was the tuple the native calls checked. The new tests change inspected spans, owner fields and the full turn both before and after validation. Incomplete evidence produces no executable text goal.

The two calls use the same native implementation. Their purpose is execution-time custody across stages, not independent algorithmic verification. The evaluation oracle separately checks original bytes, ordered ports, native receipts, field coverage and the actual result.

## Attempts, resource bounds and performance

- A field count alone could accept duplicated occurrence IDs while another required occurrence was absent. The ledger now checks distinct original `(owner, field, occurrence)` assignments.
- Separate fixed strata for nominals, coordinations and clauses could not close arbitrary nested combinations. The child-list fold replaces that depth-specific ordering.
- The original 128-firing planner limit stopped an otherwise valid 12-head literal. The planner now has a declared 1,024-firing limit. A SOP resource policy separately bounds the original scope to 64 checked anchors, 256 syntax nodes and 512 structural references, counting repeated references and nodes without lexical fields. Overflow produces a typed limit or scope residual rather than a partial plan. The native verifier retains its 16,000 UTF-16-unit and 256-input limits.
- Bound-ID and scalar-field indexes, plus per-call immutable-fact decoding and key caches, preserve matching semantics. Four differential conversation runs produced identical circuits and complete scheduler traces under the old and indexed matcher.
- Indexing alone did not fix the main scaling problem. One sealing rule enumerated both result-anchor lists before matching the original occurrence. Joining exact occurrences first removed that Cartesian product. The proof and stage firing counts stayed the same.

On the synthetic 63-head repetition, the indexed matcher before the SOP join correction took 227.4 seconds. The corrected rule took approximately 5.0 seconds, including full trace capture and concurrent local activity. It used 10/10/200/592 graph firings in semantics, analysis, validation and planning. The 16- and 32-head cases took approximately 0.43 and 1.21 seconds. These are local single-run measurements, not latency guarantees. A 64-head payload exceeded the native anchor inventory and returned a typed limit.

## Independent results

All **442 tests** and **1,526 intermediate cases** pass. The action-stage corpus now has sixteen cases across seven boundaries, including literal nesting, source custody and residual checks. These local checks do not imply success on a new natural-language panel.

The frozen panel has 30 authored English turns: 20 positives and 10 controls. Exact live delivery changes **7/20 → 5/20**. Count remains **0/10**; unary text changes **7/10 → 5/10**. All **10/10** controls remain safe. Both baseline-proven formatting pairs remain **0/2**, as do the two separately reported pairs without a working plain baseline.

The independent typed panel has eight positives and six controls. Delivery changes **3/8 → 1/8**, with **6/6** controls safe. Every retained delivery has the new source and literal-ownership proof. The two lost repetitions show that migration narrowed admission before the shared proof could help them.

Of the 15 missed live positives, eight have no bound local roles, two no candidate shape, two an invalid physical layout and three a sealed layout with a literal residual. None reaches a selected tool. The prior action panel recovers its quoted-count case, and a contract-aware supplementary replay retains the previous seven deliveries and reaches eight. Original rubric results remain separately available because its old native-output inventory assumption predates source-anchor snapshots.

The mixed replay retains all public replies and statuses on 1,368 turns, with 46 complete paths. This is preservation, not a general quality gain. No LLM judge is used for these scores.

[Frozen inputs, unchanged gold, receipts and reproduction](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/literal-owner-transfer)

## Next architectural experiment

The remaining dependency is circular: current argument nomination needs a suitable syntactic port before the physical quoted region can establish that its interior syntax is data. That rejects valid source structures and can let quoted words propose unrelated semantic instructions before ownership is known.

The next experiment should establish source regions before deriving semantic action or answer-format proposals. A generic delimiter primitive would publish source-only region and occurrence evidence under an SOP layout policy, without choosing an operation. SOP would then bind action ports to those regions, account for the original syntax, and derive effective instructions only from the appropriate source scope. Literal identity would come from the original turn and verified interval, rather than from an arbitrarily selected interior nominal.

This is proposed work. It needs isolated region, port-binding and semantic-scope tests, followed by a new independent panel before replacing more default routes. The results above remain the record of the current implementation.

[Proposed stage interfaces, source forms and migration gate](source-regions-proposal.md)
