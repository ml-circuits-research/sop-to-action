# Local execution of captured observations

`executeNativeObservations(a5.circuit)` is the standalone A6 entry for `project_relation_observations`. It accepts the typed A5 circuit or its parsed SOP wires and returns `status`, `receipt`, `results`, `dispositions`, and `circuit`. It keeps the original wires and their order.

A6 checks A5 ownership structurally. A valid invocation belongs to one A4 step, refinement, obligation, and turn. Its destination preserves the original scope and matrix information demand. Its present arguments must reproduce the source step’s captured values. A known operation uses the installed signature’s port declarations. Renaming or reordering wires preserves these relationships. A6 uses the supplied circuit directly.

The SOP projection produces an `exec.observed_relation_value` per captured graph edge, including the original subject, predicate, object, source, and source ID. Each result cites the edge, every captured semantic proof of that edge, and the original invocation and destination. Results keep `result_role=candidate_evidence`. Multiple values remain separate observations.

Every A5 disposition receives one `exec.observation_execution_disposition`. A `projected` disposition lists its complete result inventory. A `pending` disposition retains the original A5 reason. A known invocation with an absent argument or value is `incomplete` with `incomplete_invocation`. An unregistered operation or unsupported method is `unsupported`, with its own reason. A present argument that changes a source value, a forged destination, or a changed registered port mapping fails admission. The receipt reports mixed outcomes and also carries through `missing_syntax` and `no_licensed_goal`.

This entry projects existing evidence locally. External I/O and final answer selection are outside its scope. [Execution policy](../../../knowledge/stages/native-observations/catalog.sop) · [Rules](../../../knowledge/stages/native-observations/rules.sop) · [Schema](../../../knowledge/schema/execution/native-observations.sop)

The `project_record_observations` signature copies each captured record’s label, relation, value, source and source ID. Each `exec.observed_record_value` cites the record and its scoped proof refs, keeps its destination, and carries `relevance=unresolved`. Distinct record wires remain distinct even when their values are equal. [Paired frozen replay](../../planning/eval/native-record-continuity/README.md)
