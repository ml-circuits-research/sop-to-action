# Native lowering of captured observations

`lowerNativeRefinement(a4.circuit)` is the standalone A5 entry. Pass a native A4 refinement circuit or its typed SOP wires. It returns `status`, `receipt`, `invocations`, `destinations`, `dispositions`, and `circuit`.

A5 checks the structure and ownership of the A4 handoff. The caller can rename or reorder A4 wires. The check uses the original A3 obligation, declared information demand, unique supported A2 assessment, knowledge receipts, and exact captured evidence and edges. It also verifies the ownership of pending blockers and provisional members. A5 preserves the supplied circuit and its wire order. The validation reads it directly.

The installed SOP signature describes a local `project_relation_observations` invocation for an admitted `observed_relation_read` step. Its port declarations name the exact source fields. Two scalar arguments carry the subject and predicate. Two reference-list arguments carry all observation proofs and graph edges. The `lower.local_invocation` cites the original refinement and read step, obligation and turn. Its destination cites the original scope and matrix value demand with `result_role=candidate_evidence`. A multi-value read retains all its values as separate referenced edges.

Each A4 refinement yields one disposition. A `lowered` disposition cites the local invocation. A `pending` disposition retains the A4 reason and its original refinement, including the blocker and member references. The rules reserve `unsupported_method` for an admitted refined method with no installed signature. The current A4 contract exposes one valid refined family. Invalid refined-step claims fail admission. The turn receipt distinguishes mixed dispositions, missing syntax and an unlicensed goal.

The invocation is a description of a pure projection of already captured data. Its destination describes where later candidate evidence belongs. Answer selection and I/O remain outside this API. [SOP signatures](../../../knowledge/stages/native-lowering/signatures.sop) · [Lowering rules](../../../knowledge/stages/native-lowering/rules.sop) · [Schema](../../../knowledge/schema/lowering/native-lowering.sop)

The captured-record signature takes typed `sem.native_record_evidence` and `kb.record` references from the A4 step. Its destination retains the original record scope, matrix demand and candidate-evidence role. [Paired frozen replay](../../planning/eval/native-record-continuity/README.md)
