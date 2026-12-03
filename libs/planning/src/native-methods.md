# Native method instantiation

`instantiateNativeMethods(a3.circuit, { catalog })` is an opt-in planning pass. It accepts the typed A3 preservation circuit, including optional native event frames. It returns `status`, `receipt`, `candidates`, `bindings`, `blockers`, and `circuit`. It keeps the A3 evidence and obligation dispositions intact. Its inputs and outputs are distinct from the ordinary `refinePlanningGoals` pass.

A method declaration identifies a semantic frame and a typed intended `result_kind`. Parameter declarations name event roles and the kind of evidence needed at each role. This implementation admits preparatory methods, and each method has at least one required parameter.

```sop
@method.structure plan.native_method_declaration frame=$command.create purpose=preparatory result_kind=artifact_structure_specification label="Specify artifact structure"
@method.structure.artifact plan.native_method_parameter method=$method.structure role=theme value_kind=nominal_mention required=true
```

Passing `catalog` replaces the installed method catalog for that call. A method can target a new event family by citing an actual frame declaration supplied through A2 and preserved by A3. Distinct applicable methods remain separate candidates. The catalog rejects duplicate signatures with the same frame, result kind, and parameter requirements. Each candidate copies its declaration’s result kind and references the A3 obligation, event hypothesis, and parameter bindings. The result kind describes a proposed refinement target for a later compiler.

For each parameter, a `plan.native_method_binding` carries the applicable A2 roles and port witnesses. Its status is one of the following.

- `bound` supplies a native nominal for a `nominal_mention` parameter when exactly one directly supported role supplies it.
- `open` records a missing role or port. An optional open parameter can remain on an eligible candidate.
- `ambiguous` retains multiple role or port possibilities, including a single tentative port.
- `unverified` retains a supported native mention whose requested proof kind is `verified_payload` or `verified_identity`. A message description and a recipient name can supply these mention witnesses. A3 event evidence lacks verified payload bytes and account identity.

An imperative frame with native polarity marked `unmarked` and a supported artifact mention can be eligible to propose an artifact-structure specification. Question form, explicit native negation, an unresolved alternative interpretation, a typed response restriction, dependent scope, or an unresolved reference on a required parameter can keep the candidate pending. A pending required binding also blocks eligibility. Each blocker cites its original evidence or its binding. Receipts distinguish empty or unlicensed A2 input, no matching method, eligible or pending candidates, and mixed outcomes.

Candidates always carry `authority=none`. They describe what could be refined and the evidence still needed. [SOP declarations](../../../knowledge/stages/native-methods/catalog.sop) · [Rules](../../../knowledge/stages/native-methods/rules.sop) · [Schema](../../../knowledge/schema/planning/native-methods.sop)

## Local preparation under an assumption

`instantiateNativeMethods(a3.circuit, { assumeRolePreferences: true })` may prepare a nominal-mention binding using advisory A2 preferences retained by its A3 obligation. A `plan.native_method_assumption_policy` explicitly licenses local preparation for a parameter. The installed policy covers the creation theme. Custom method catalogs can supply an explicit `assumptionPolicy` array for their own parameters. An empty array disables this path for a call.

A directly supported port must have an explicit preference over every other port in its role. The proposed order must be acyclic across all contenders. The binding keeps the full option set and cites a `plan.native_method_assumption`, which identifies the chosen port, scope, method parameter, original comparisons, and authorizing preparation policy. The binding and the unblocked method candidate carry `status=assumed`. They remain distinct from a directly bound, eligible method. A question can retain a tentative mention while its method remains pending with the original question blocker. Negation, unresolved scope, entity-reference uncertainty on the favored port, and methods requiring payload or identity proof keep the assumption path closed. Every candidate still has `authority=none`.

[Scoped A3 continuity](goal-preservation.md) · [Ablation and controls](../eval/native-method-assumptions/README.md)

## Contextual nominal preparation

`instantiateNativeMethods(a3.circuit, { assumeContextualMentions: true })` can use a previous native mention from a typed A2 participant option. The SOP policy must explicitly license the nominal-mention parameter. The port must be a directly supported complement with its own A3 participant site. The selected option must be the unique latest eligible history option, with the matching A2 preference and historical frame evidence. Other history options remain visible. A latest-tier tie, a competing local option, missing contextual evidence, or an unanchored open role leaves the parameter open.

A `plan.native_method_context_assumption` keeps the current pronoun, prior nominal and frame, preference, policy, and all contenders distinct. Its candidate and parameter are still advisory. A question or unresolved dependent scope can retain a hypothetical mention while the method remains pending. The policy supplies no payload bytes, identity verification, or authority. The contextual rewrite-input declaration appears only for the exact obligation with such a premise. Use an explicit `contextPolicy` with a custom method catalog, or an empty array to disable the installed contextual admission rules for a call. [Contextual replay and controls](../eval/native-method-context/README.md)
