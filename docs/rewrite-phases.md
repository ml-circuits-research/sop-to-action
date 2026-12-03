---
title: Rewrite phases and stage strategies
---

# Rewrite phases and stage strategies

Olivaw runs twelve named wire stages. Each stage declares the types it reads, the wires it can write, its rule or binding worlds, and its execution budget. The reference strategies use the shared Node graph and wave executors. The SOP catalog holds domain rules, method eligibility, templates, and declared task policies. The library directories package reusable code within this repository, with the production adapter loading the canonical catalog. [Library map](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/README.md) · [Stage declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop)

## From reader input to the stage circuit

The chat adapter validates the selected syntax circuit returned by the external reader. It adds the original `turn.input`, a numbered `turn.context`, and source-aligned `turn.lexical_span` wires for the admitted syntax. For a recognized supplied-text envelope, the adapter also adds a verified `turn.passage` whose text and offsets are taken from the original turn. Any facts carried from the previous completed turn are included in the input circuit. Source-grounded SOP forms can still act on eligible quoted input when the reader returns an empty circuit. [Reader and admission](architecture.md) · [Source-region contract](source-regions.md)

Stages pass the accumulated circuit forward and select admitted inputs for each entry. An input can reference earlier evidence that the current stage does not select as a rule operand. The schema names below identify the declared boundaries. The production compiler uses the shared type validator for their wire definitions. [Wire reference](wire-reference.md)

## The twelve installed phases

| Stage and owner | Boundary | Inputs, method and outputs |
| --- | --- | --- |
| `source_analysis` · `semantics.node` | `syntax` → `source_regions` | Reads the original turn, any admitted passage, syntax owners and lexical spans, and the delimiter policy. A native scanner records the input snapshot and status. A verified scan publishes top-level opaque literal regions, an ordered tape of outside items and literal references, and reader occurrence custody. Plain, excluded, invalid and limit outcomes carry their corresponding scanner status. |
| `syntax_to_semantics` · `semantics.node` | `source_regions` → `semantics` | Matches syntax, source geometry, and eligible local context. Emits nominal phrases, reference sites, candidate and resolution evidence, supplied-directive and relation witnesses, action role and layout evidence, and supported answer obligations. Source-form rules can bind a complete action or a content and presentation partition without a syntax clause. |
| `expression_analysis` · `semantics.node` | `semantics` → `expression_analysis` | Selects a source-backed expression interval from an admitted question, imperative, fragment, or numeric action role. The declared grammar supplies lexemes, operators and binding powers. The native parser emits `expr.token`, `expr.node`, and `expr.parse_result` with exact source coordinates. This phase also requests independent source or layout rechecks where applicable. Recheck evidence can remain internal to the phase. |
| `expression_validation` · `semantics.node` | `expression_analysis` → `validated_expression` | Joins the expression request, raw bytes, parse receipts, declared grammar and operation mappings. It checks token geometry, complete ordered inventory, reachable nodes and binding power. Separate rules attest independent layout and source-scan tuples. It emits `ground.expression_verified` and token or node proofs, `ground.application_verified`, or source-tape and tuple seals when their corresponding requirements hold. |
| `syntax_to_plan` · `planning.node` | `validated_expression` → `goal` | Checks which fully supported request shapes the current evidence licenses. It binds the relevant source, reference, operand roles, and constraints to goal wires, such as `plan.goal`, `plan.arithmetic_goal`, `plan.text_goal`, `plan.extract_goal`, or document and reshape goals. It also records some unresolved conditions, such as document holes. A neutral parse or literal span alone supplies no action authority. |
| `plan_refinement` · `planning.node` | `goal` → `plan` | Tests method eligibility, resolves the declared method preference when it gives a unique winner, and produces concrete steps and links. Examples are a scoped graph lookup with predicate and namespace, an ordered `plan.pair`, an arithmetic root, an exact-budget extract, a layout with bound fields, or a state plan found by bounded search. |
| `plan_to_tool` · `lowering.node` | `plan` → `invocation` | Turns eligible steps into typed primitive invocations. It preserves role order, evidence and source or effect obligations. Arithmetic lowering creates value destinations and references to ordered operands. A paired lookup emits independent invocations whose result roles remain tied to the pair. |
| `tool_execution` · `execution.node` | `invocation` → `result` | Runs declared native bindings when their dependencies are ready. Publishes typed results, source records or edges, edit spans, extraction selections, transformation units and producer receipts as appropriate. This is the native-interface stage. Some other graph stages also declare bounded source, verification or retrieval primitives. |
| `effect_verification` · `execution.node` | `result` → `verified_result` | Checks eligible successful results against source and output mappings, plan and producer evidence, or the requested answer shape. A successful reshape requires a `tool.span_map_result`. A requested one-word answer is checked against the complete value. Verification can report mismatch or invalid evidence. There can be an empty handoff when no applicable result needs verification. |
| `result_to_reply` · `realization.node` | `verified_result` → `message` | Joins results by their goal, step and proof references. Chooses a supported response construction such as a sourced `cnl.property_statement`, an ordered comparison, explicit unavailability or ambiguity wording, or a render request backed by a verified projection. It can also publish `session.focus` for a sourced description or property. |
| `realization` · `realization.node` | `message` → `reply` | Renders `cnl.render` and supported composition activations using declared templates and ordered parts. The stage requires a nonempty `chat.reply`. The turn adapter requires exactly one reply and retains its source and template references. |
| `session_export` · `memory.node` | `reply` → `session` | Checks which delivered reply and producer chain license a reusable artifact. Exports eligible `session.artifact` wires and any supported `session.required_unit` wires, such as a protected recipient header or a required request sentence. A reply without an eligible artifact can export nothing. |

The first four stages, effect verification and session export are advisory in the declared stage inventory. A conditional evidence requirement still applies to an eligible input, and an interrupted stage is different from a quiescent stage with empty output. The scheduler, rule stratum, evidence requirement and public answer each have distinct checks. [Transformation contracts](circuit-transformations.md) · [Stage evaluation](evaluation.md)

## Binding incomplete requests and carrying evidence

The current rules fill particular missing roles when their own evidence is sufficient. Explicit words, syntax edges, literal intervals and supplied passages can bind roles within a supported request. A factual reference such as “its” can bind to a uniquely licensed description focus from the immediately previous turn when its lexical occurrence and grammatical site are verified. In-turn mention rules can record possible antecedents and their scope. The interpreter can expose `bound`, `ambiguous`, `candidate_only`, `no_candidate`, or `unassessed` resolution evidence for the supported reference forms. [Factual reference trace](semantic-stage.md#how-its-reaches-a-capital-lookup) · [Reference rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-semantics/reference.sop) · [Resolution outcomes](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-semantics/resolution-state.sop)

A supported “And …?” or “What about …?” fragment can bind a new nominal subject to the prior focus relation. An artifact revision can bind a unique immediately prior artifact through a supported reference and preserve its protected units. For documents, the goal retains explicit audience, body or communicative-act evidence when available. Missing content, unsupported tone, ambiguous audience and unbound scope can produce `plan.document_hole` wires. Document refinement requires the corresponding readiness proof. [Follow-up rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/followup.sop) · [Document grounding](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/document.sop) · [Artifact continuity](semantic-stage.md#what-crosses-a-turn-boundary)

The session adapter builds the next frame from the completed turn's declared carry outputs, including focus from reply selection and artifacts and required units from export. It qualifies their addresses by the producing turn, rewrites internal references together, and checks that the carried graph is closed. Each completed turn replaces the prior frame. An unrelated completed turn without an export can therefore remove usable context. The carried frame lives in process and belongs to one session. SQLite supplies source knowledge, while the session frame holds conversational context. [Carry-frame implementation](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/memory/src/session-frame.mjs) · [Turn adapter](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/program.mjs)

The runtime's recovery scope is limited to these declared forms and installed lexical, factual and method lookups. Partial goal representations and diagnostics depend on the task family. General joint completion, persistent task state, open-ended goal decomposition, and a universal clarification-last controller are proposals in the [refactoring plan](https://github.com/ml-circuits-research/sop-to-action/blob/main/refactory_plan.md).

## Knowledge and preferences

The in-memory knowledge provider accepts fixture records, graph edges and aliases. The SQLite provider opens an installed knowledge pack read-only. Both expose bounded record lookup and, where graph data is available, label resolution, display labels and neighboring edges. Exact normalized label and relation match, declared namespace or prefix scope, and evidence IDs are part of the lookup contract. Competing subjects or object values and missing or unavailable data have distinct outcomes. Graph equality compares entity identifiers. The current graph projection carries a bounded set of predicates and entity-valued objects without time-qualified statements. [Knowledge and sources](knowledge.md) · [Provider implementation](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/knowledge/src/store.mjs)

The compiler reads stage preferences and context from the catalog. An installed refinement preference ranks the `scoped` lookup tier over the `default` tier. Candidates and dominance evidence remain visible in the trace. Declared source policies control delimiter and presentation forms. Method and layout declarations encode supported text transformations, sentence bounds, document register and fictional state-search ordering. These are scoped data used by rules. The narrow current-turn tone support applies only to installed document layouts, and the carry frame has no general user-preference store. [Method preference declaration](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/plan-refinement.sop) · [Method comparison fixtures](circuit-transformations.md#what-executes-today)

## Strategy contract and conformance

`createStageStrategies` selects a reference or override for each declared stage. An override named for the stage takes precedence over one for its owning library. Reference IDs use `<library>.node`. A catalog override can replace ordered `ruleWorlds`, `contextWorlds`, or `bindingWorlds` for an owned stage. The inherited interface, input/output schemas, readable and writable types, requirements and budget remain the stage's contract. The compiler checks the loaded SOP, rule references, native binding registrations, and the permitted scope before running a turn. [Strategy API](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/stages.mjs) · [Stage compiler](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/program.mjs)

The opt-in planning fixture is a real alternative rule world for a closed, single-subject property goal with one matching declared graph method. For the closed Finland capital goal, the default emits an indexed record lookup and the alternative emits a graph lookup with the capital predicate P36 and the declared entity namespace. Both retain the goal, subject and relation. The test lowers the two steps to their respective invocations. The replacement world's scope is the tested closed goal. Chat uses the full reference catalog by default. [Alternative rule world](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/strategy-fixtures/graph-method.sop) · [Strategy conformance tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/stage-strategies.test.mjs)

```js
const stageStrategies = {
  planning: {
    id: 'planning.graph-method',
    program: {
      plan_refinement: { ruleWorlds: ['strategy-fixtures/graph-method.sop'] },
    },
  },
};
```

Pass this object as `stageStrategies` to `createStageRunner`, `runStageCorpus`, or `createSynthesizer`. Use an isolated case to compare the fixture strategy with the full reference on the shared boundary. Every stage can be inspected using `/debug` for the latest completed turn, with `/debug full` adding its input circuit. A live trace identifies the library and strategy ID separately from the catalog fingerprint. The hash covers the stage declaration, selected SOP rule and binding text, preferences and context text. Native JavaScript implementation bytes and the JavaScript callback identity are outside that hash. Record the revision and strategy ID when comparing results. [Debug command](https://github.com/ml-circuits-research/sop-to-action/blob/main/demo-chat/README.md) · [Runner API](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/runner.mjs)

A trusted JavaScript strategy can supply an `executeWaves` callback. The conformance fixture serializes independent arithmetic firings into three waves where the reference uses two. Both schedules produce the same typed output and exact value `12`. The callback gets snapshots of stage inputs, isolated registry descriptors and its declared budgets. The wrapper checks firing readiness, signatures, wave and firing bounds, replay equality, and quiescence before accepting a result. The stage validator checks the resulting wires. These checks establish structural execution custody. Independent expected outputs check result meaning, including arithmetic values and conclusions drawn by graph rules. [Wave verifier](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/kernel/src/wave-executor.mjs) · [Scheduler fixture](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/stage-strategies.test.mjs)

Schema validation covers declared types, fields, kinds, cardinalities, reference types, and required reference presence. The execution signature separately constrains the types a stage may write and consume. Generated wire addresses may differ across compliant strategies. Explicit source and goal addresses, preallocated output addresses, repeated slot order, operand multiplicity and reference topology stay significant. Rule receipts identify the firing and writes. An identical value at a different source occurrence supplies different evidence. [Schema and replay contracts](circuit-transformations.md#identity-and-shared-context-across-interpreters) · [Canonical schemas](https://github.com/ml-circuits-research/sop-to-action/tree/main/knowledge/schema)

The installed strategies share the Node executor. Maude, e-graphs, HTN-style decomposition and general abductive completion appear in the [refactoring plan](https://github.com/ml-circuits-research/sop-to-action/blob/main/refactory_plan.md).

## A typed capital handoff

The benchmark case starts with admitted syntax for “Name the capital of Estonia.” Its property relation binds the subject and property to `plan.goal`. The declared P36 method yields `tool.graph_lookup`. The controlled graph supplies Q191 → P36 → Q1770 and the English display text Tallinn. The result and CNL statement retain the graph evidence link. This excerpt uses the fixture's short addresses. [Benchmark fixture construction](https://github.com/ml-circuits-research/sop-to-action/blob/main/tools/eval-library-benchmark-cases.mjs)

```sop
@goal plan.goal source=$x0 property_source=$x2 label="Estonia" relation=capital
@statement cnl.property_statement result=$result attribute="capital" entity="Estonia" value="Tallinn"
@template.property_statement cnl.template scope=property_statement status=found pattern="The {attribute} of {entity} is {value}."
@message cnl.render input=$statement input=$template.property_statement
@reply chat.reply text="The capital of Estonia is Tallinn." result=found source=$statement template=$template.property_statement
```

This chain exercises the reference method from the recorded syntax through CNL. The Finland strategy fixture starts later at a closed refinement goal. It compares two permissible planning methods on that input. [Live Portugal trace](architecture.md#from-a-capital-question-to-controlled-english) · [Evaluation fixture layout](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/README.md)

## Isolated circuits, admissible results and chained tests

The shared evaluator accepts the Markdown suite through `npm run eval:circuits` and the earlier JavaScript fixture interface through `npm run eval:stages`. An isolated Markdown case defines `Context`, `Request` and `Result` as SOP blocks. Context can supply case-local records, edges, session facts, templates and policies. The runner opens a fresh fixture store for each case. It validates the declared result patterns independently before execution and rejects unknown fields in nested variant metadata. In alternatives mode, one numbered variant must match the complete public output graph. Exact variants declare every slot. Pattern variants may omit slots while still asserting output cardinality, specified values and references. An expected output address already present in the input stays pinned. Fresh output aliases can be renamed consistently with their references. [Case format and reproduction](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/README.md)

To test an open set, a case declares `resultPolicy: "constraints"`. A `Required` SOP graph must jointly match a subgraph of the public output. A `Forbidden` graph, when supplied, must have no match. Additional schema-valid outputs are admissible under this policy when they preserve the requirements and trigger no prohibition. Example variants and named signal patterns can help explain which method or evidence appears. Their match results have no scoring weight in constraints mode. [Admissibility tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/test/stage-cases.test.mjs)

The closed capital fixture requires the `plan.step` on the original goal and subject. It also forbids a population step on that goal. These are two of the fixture's actual result blocks.

```sop
@bound plan.step goal=$goal relation=capital label="Finland"
```

```sop
@wrong plan.step goal=$goal relation=population
```

Separate signals report the direct capital predicate and the indexed lookup method. The conformance test removes the example for the graph lookup and checks that this valid output still passes on the required and forbidden conditions. It also checks rejection when a forbidden step appears or the required role binds to the wrong goal. [Capital case and other refinement fixtures](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/evaluation/cases/plan_refinement) · [Conformance test](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/test/stage-cases.test.mjs)

Scenario cards can also name a predecessor and a step number. The continuity checker confirms that a declared result variant supplies the preserved handoff in the successor's authored input. A separate test feeds actual stage outputs forward without inserting gold between steps. It checks the final reply and its connection to the actual render and source wires. The three benchmark-derived chains cover the Estonia capital lookup, the workshop arithmetic answer `56`, and a contraction expansion that retains a possessive. They start at declared intermediate inputs, with controlled facts and original evidence. Reader coverage and performance on unbound conversation turns are measured separately. [Chained tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/test/benchmark-continuity.test.mjs) · [Conversation evaluation](evaluation.md)

```sh
npm run eval:circuits
npm run eval:circuits:smoke
npm run eval:circuits -- --timing --stage effect_verification
npm run eval:circuits -- --case plan_refinement/strategy-equivalence/closed-capital-goal
node --test libs/evaluation/test/*.test.mjs test/stage-strategies.test.mjs
```

Add `--timing` to record phase timings for compilation, fixture preparation, stage execution, and result checking. Each stage reports the count of transformations that reused a compiled context and their nearest-rank p50 and p95 in milliseconds. Warm timings retain the same execution and result assertions. They measure the selected typed stages with a cached compiler and fresh per-case fixture context. [Timing implementation](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/run.mjs)

The refactor checks passed **2,274 of 2,274** Markdown cases across all twelve stages, with at least 100 per stage and 736 expected-empty results. All 16 evaluator tests passed, including schema and address checks, admissibility, timing and the three composed chains. The paired broad run reused saved syntax for 1,368 turn executions across the fixed, WildBench and three WildChat cohorts. Public replies and statuses agreed on every turn, and the required-stage completion count stayed at **46 of 1,368**. These measurements cover typed stage correctness, the three tested compositions, and replay compatibility on that sample. [Stage counts and replay scope](evaluation.md#library-refactor-verification)
