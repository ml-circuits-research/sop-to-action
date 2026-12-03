---
title: Rewrite phases and stage strategies
---

# Rewrite phases and stage strategies

Olivaw runs twelve named wire stages. Each stage declares the types it reads, the wires it can write, its rule or binding worlds, and its execution budget. The reference strategies use the shared Node graph and wave executors. The SOP catalog holds domain rules, method eligibility, templates, and declared task policies. The library directories package reusable code within this repository, with the production adapter loading the canonical catalog. [Library map](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/README.md) · [Stage declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop)

## Logical boundaries A1–A7

The external formaliser supplies **A1 syntax**. Inside this repository, **A2 semantics** interprets that syntax with earlier typed frames. **A3 goal formation** and **A4 plan refinement** belong to planning. **A5 lowering** produces tool calls. **A6 execution** produces results and verifies effects. **A7 realization** composes the controlled natural language (CNL) answer. Each stage can retrieve relevant evidence under its own contract. Memory and the rewrite kernel are shared services.

A2's independent evaluation passes only native syntax and typed history. It measures the semantics of a turn before testing planning. The twelve named phases below describe the existing demo runtime, including its older source-aware adapter. A passing demo fixture and a passing native A2 fixture exercise different entry points. [Boundary contracts and acceptance order](https://github.com/ml-circuits-research/sop-to-action/blob/main/refactory_plan.md#a1a7-circuit-boundaries)

## Native A3 goal formation

The standalone A3 entry accepts the actual current A2 circuit, including any scoped memory evidence. For each semantic root it emits one open obligation. Its refinement kind identifies an information question, a requested action or a composite whose internal relationship is unresolved. The obligation cites its native anchor, supported roles, qualifiers and gaps. A response qualifier with several possible targets remains a separate, unresolved wire. Each consumer can trace an obligation back through typed evidence.

The 108-case A3 suite preserves 193 obligations. It runs in isolation or with the original A2 stage producing the input again. All nine circuits in a masked Sol review were adequate for this handoff, including the two that correctly preserved a missing or unlicensed goal. A separate 31-case experiment reopens SQLite history and follows graph evidence through A2 and A3, including tied subjects and exceeded retrieval budgets. [A3 API and schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/src/goal-preservation.md) · [Cases, checks and review](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/planning/eval/goal-continuity) · [SQLite controls](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/planning/eval/session-knowledge)

## Native A4 plan refinement

A4 accepts a typed A3 circuit and follows goal ownership and evidence references. A supported matrix value question can yield a declarative read step with the subject, predicate and observed graph edges. An unresolved compound goal can yield provisional subgoals whose activation stays pending. A blocker records which evidence or method is missing. Equivalent upstream strategies may rename and reorder their wires.

Run `npm run eval:a4` to check the frozen handoffs. Across 108 official inputs captured without a knowledge store, all 193 obligations remained pending and 47 provisional subgoals were retained. Fourteen separate SQLite controls include five refined obligations with eight verified edge joins and ten pending obligations. This tests evidence-backed refinement for a narrow method family. Native coverage of ordinary action requests remains open. [Native A4 contract and SOP rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/src/native-refinement.md) · [Cases, replay commands and results](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/planning/eval/plan-refinement)

### Advisory method candidates

A separate A4 experiment instantiates SOP method declarations over the native event roles retained by A3. A declaration identifies a preparatory result kind, each required binding and the evidence that can support it. On 480 saved official turns the framed chain retained all 698 obligations. It produced preparatory candidates on 130 distinct obligations, with 100 eligible and 30 pending. Every eligible result proposed the same kind of work, specifying an artifact structure. The six-case review judged one adequate, three partial and two misleading. Missing constraints and inherited semantic gaps still affect the usefulness of formal eligibility. [Method API and declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/src/native-methods.md) · [Independent controls and review](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/planning/eval/native-methods)

## Native A5 lowering

A5 consumes a typed A4 circuit. Its first SOP signature projects previously captured graph observations into an invocation description with a subject, predicate, evidence list, edge list and a candidate-evidence destination scoped to the original goal. Pending A4 refinements retain their reasons. The invocation describes the work for A6.

Run `npm run eval:a5` to check 122 stored A4 handoffs. All 193 official-sample obligations remained pending. Across 14 controlled SQLite handoffs, five obligations yielded local invocation descriptions carrying eight verified edges. One carried four values. All six pairs in the masked review were adequate for lowering fidelity. [A5 API and signatures](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/lowering/src/native-lowering.md) · [Cases and review](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/lowering/eval/native-observations)

## Native A6 local execution

A6 executes a pure descriptor against the observations already present in the incoming circuit. The result ties each observed object to its source edge, subject, predicate, proof and scoped destination. Several distinct captured values remain separately inspectable. The stage can also return a pending disposition or identify an incomplete or unsupported operation.

Run `npm run eval:a6` for 122 isolated handoffs. All 193 official obligations remained pending. In the separate SQLite controls, five descriptors returned eight candidate values, including four from one descriptor. All 122 replays on fresh inputs produced the same results. Six masked cases were adequate for execution fidelity. Selecting and phrasing a user-facing answer belongs to A7. [Execution API and rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/execution/src/native-observations.md) · [Cases, controls and review](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/execution/eval/native-observations)

## Native A7 realization

A7 fills English SOP templates from scoped A6 values or pending reasons. An observation retains its source and destination. A bounded display-name lookup can name the subject and object. When a name is unavailable, A7 can report that an unnamed value was recorded. The exact term stays in the circuit. The stage also distinguishes pending actions from observed values in a mixed result.

Run `npm run eval:a7` for 122 frozen handoffs, plus five display-name controls. Eight observed values were rendered by the SQLite-backed controls, with 13 label lookups. All 108 official-sample inputs produced status explanations. Those official inputs yielded zero factual answers. The separate masked review found repetitive wording on multi-value and pending cases and one disputed explanation. The stage is independently callable. [A7 API and SOP catalog](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/realization/src/native-observations.md) · [Coverage and Luna/Sol review](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/realization/eval/native-observations)

## Where the native implementation lives

This inventory covers the native stage entry points, the selectable A4 preparation strategies and their statically imported runtime modules. Each module is counted once under the stage that owns its circuit contract. A validator for A5 output belongs to A5 even when A6 calls it. Lines count physical JavaScript lines containing a token, excluding comment-only and blank lines. SOP counts are installed `graph.rule` wires, including optional strategies. A rule may validate ownership or report a pending state.

| Level | First module to read | JS files | JS lines | SOP rules |
| --- | --- | ---: | ---: | ---: |
| A2 | [Semantic turn and history](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/src/native-session.mjs) | 15 | 1,475 | 229 |
| A3 | [Goal preservation](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/src/goal-preservation.mjs) | 4 | 569 | 17 |
| A4 | [Refinement](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/src/native-refinement.mjs) and [method preparation](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/src/native-methods.mjs) | 3 | 363 | 91 |
| A5 | [Invocation lowering](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/lowering/src/native-lowering.mjs) | 2 | 231 | 11 |
| A6 | [Observation execution](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/execution/src/native-observations.mjs) | 3 | 215 | 11 |
| A7 | [Controlled realization](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/realization/src/native-observations.mjs) | 2 | 295 | 18 |
| Total | | 29 | 3,148 | 377 |

The same imports reach five shared kernel modules with 1,486 token-bearing lines. They implement SOP syntax, the circuit representation, schema validation, graph rewriting and wave execution. The figures exclude the demo adapter, storage implementations, tests and evaluation. The active browser manifest records the catalog revision. [Graph rule interpreter](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/kernel/src/graph-rules.mjs) · [Wave executor](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/kernel/src/wave-executor.mjs)

## How many tools can a circuit call?

The native A5 catalog has **one invocation type**, `lower.local_invocation`, and **one installed operation**, `project_relation_observations`. Its signature has four ports for subject, predicate, evidence and edges. Each admitted read step creates one invocation with a destination. A6 projects the captured values and records their provenance. A7 composes the CNL response. In the frozen 122-case A5 suite, the 108 official cases produced zero invocations and the 14 SQLite cases produced five, with 20 argument wires and five destinations. Those five invocations yielded eight values in A6. [Signature](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/native-lowering/signatures.sop) · [A5 receipt](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/lowering/eval/native-observations/receipt.json) · [A6 receipt](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/execution/eval/native-observations/receipt.json)

The compiled default demo program has **15 tool invocation types at execution**. Its lowering rules can emit 12 of them. Three are generated while executing a previous call. There are 31 distinct primitive bindings across the twelve demo stages after excluding the shared graph-rule executor. Two helper primitives are reused in multiple stages. A binding count measures installed capabilities. The number of actual calls depends on the turn.

| Demo capability | Call wire types |
| --- | --- |
| Knowledge and article lookup | `tool.lookup`, `tool.graph_lookup`, `tool.article_summary` |
| Arithmetic, sequences and field comparison | `tool.arithmetic`, `tool.sequence`, `tool.field_compare` |
| Text transformation and rendering | `tool.text_transform`, `tool.reshape`, `tool.template_render` |
| Extract source units | `tool.segment_extract` emits `tool.select_extract`, which can emit `tool.join_extract` |
| Apply an edit to source spans | `tool.edit_scan` can emit `tool.edit_apply` |
| Execute a state-space plan | `tool.state_execute` |

Earlier demo bindings scan sources and expressions, recover grammatical structure, probe identity and graph paths, or search a state space. Later bindings verify effects, select an excerpt and realize CNL. The demo's 15 execution bindings are separate from the native A5/A6 operation catalog. [Compiled stage declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop)

## From reader input to the installed demo circuit

Each interpreter can request additional facts, rules and preferences from memory to settle an obligation in its own schema. Semantic interpretation preserves the user's expressed goals and relevant context, including unsupported wishes and unresolved readings. Evaluate it by asking whether another reader can recover what the user asked and what remains uncertain. Method availability, dependency ordering and tool signatures enter during planning and lowering. Execution contributes observed results. A circuit can therefore be faithful at one boundary and expose a precise gap at the next. [Stage responsibilities and acceptance criteria](https://github.com/ml-circuits-research/sop-to-action/blob/main/refactory_plan.md#a-stage-explains-the-question-it-owns)

The chat adapter validates the selected syntax circuit returned by the external reader. It adds the original `turn.input`, a numbered `turn.context`, and source-aligned `turn.lexical_span` wires for the admitted syntax. For a recognized supplied-text envelope, the adapter also adds a verified `turn.passage` whose text and offsets are taken from the original turn. Any eligible carried facts from session history are included in the input circuit. Source-grounded SOP forms can still act on eligible quoted input when the reader returns an empty circuit. [Reader and admission](architecture.md) · [Source-region contract](source-regions.md)

Stages pass the accumulated circuit forward and select admitted inputs for each entry. An input can reference earlier evidence that the current stage does not select as a rule operand. The schema names below identify the declared boundaries. The production compiler uses the shared type validator for their wire definitions. [Wire reference](wire-reference.md)

## The twelve installed phases

| Stage and owner | Boundary | Inputs, method and outputs |
| --- | --- | --- |
| [`source_analysis`](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/semantics/cases/source_analysis) · `semantics.node` | `syntax` → `source_regions` | Reads the original turn, any admitted passage, syntax owners and lexical spans, and the delimiter policy. A native scanner records the input snapshot and status. A verified scan publishes top-level opaque literal regions, an ordered tape of outside items and literal references, and reader occurrence custody. Plain, excluded, invalid and limit outcomes carry their corresponding scanner status. |
| [`syntax_to_semantics`](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/semantics/cases/syntax_to_semantics) · `semantics.node` | `source_regions` → `semantics` | Matches syntax, source geometry, and eligible local context. Emits nominal phrases, reference sites, candidate and resolution evidence, supplied-directive and relation witnesses, action role and layout evidence, and supported answer obligations. Source-form rules can bind a complete action or a content and presentation partition without a syntax clause. |
| [`expression_analysis`](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/semantics/cases/expression_analysis) · `semantics.node` | `semantics` → `expression_analysis` | Selects a source-backed expression interval from an admitted question, imperative, fragment, or numeric action role. The declared grammar supplies lexemes, operators and binding powers. The native parser emits `expr.token`, `expr.node`, and `expr.parse_result` with exact source coordinates. This phase also requests independent source or layout rechecks where applicable. Recheck evidence can remain internal to the phase. |
| [`expression_validation`](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/semantics/cases/expression_validation) · `semantics.node` | `expression_analysis` → `validated_expression` | Joins the expression request, raw bytes, parse receipts, declared grammar and operation mappings. It checks token geometry, complete ordered inventory, reachable nodes and binding power. Separate rules attest independent layout and source-scan tuples. It emits `ground.expression_verified` and token or node proofs, `ground.application_verified`, or source-tape and tuple seals when their corresponding requirements hold. |
| [`syntax_to_plan`](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/planning/cases/syntax_to_plan) · `planning.node` | `validated_expression` → `goal` | Checks which fully supported request shapes the current evidence licenses. It binds the relevant source, reference, operand roles, and constraints to goal wires, such as `plan.goal`, `plan.arithmetic_goal`, `plan.text_goal`, `plan.extract_goal`, or document and reshape goals. It also records some unresolved conditions, such as document holes. A neutral parse or literal span alone supplies no action authority. |
| [`plan_refinement`](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/planning/cases/plan_refinement) · `planning.node` | `goal` → `plan` | Tests method eligibility, resolves the declared method preference when it gives a unique winner, and produces concrete steps and links. Examples are a scoped graph lookup with predicate and namespace, an ordered `plan.pair`, an arithmetic root, an exact-budget extract, a layout with bound fields, or a state plan found by bounded search. |
| [`plan_to_tool`](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/lowering/cases/plan_to_tool) · `lowering.node` | `plan` → `invocation` | Turns eligible steps into typed primitive invocations. It preserves role order, evidence and source or effect obligations. Arithmetic lowering creates value destinations and references to ordered operands. A paired lookup emits independent invocations whose result roles remain tied to the pair. |
| [`tool_execution`](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/execution/cases/tool_execution) · `execution.node` | `invocation` → `result` | Runs declared native bindings when their dependencies are ready. Publishes typed results, source records or edges, edit spans, extraction selections, transformation units and producer receipts as appropriate. This is the native-interface stage. Some other graph stages also declare bounded source, verification or retrieval primitives. |
| [`effect_verification`](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/execution/cases/effect_verification) · `execution.node` | `result` → `verified_result` | Checks eligible successful results against source and output mappings, plan and producer evidence, or the requested answer shape. A successful reshape requires a `tool.span_map_result`. A requested one-word answer is checked against the complete value. Verification can report mismatch or invalid evidence. There can be an empty handoff when no applicable result needs verification. |
| [`result_to_reply`](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/realization/cases/result_to_reply) · `realization.node` | `verified_result` → `message` | Joins results by their goal, step and proof references. Chooses a supported response construction such as a sourced `cnl.property_statement`, an ordered comparison, explicit unavailability or ambiguity wording, or a render request backed by a verified projection. It can also publish `session.focus` for a sourced description or property. |
| [`realization`](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/realization/cases/realization) · `realization.node` | `message` → `reply` | Renders `cnl.render` and supported composition activations using declared templates and ordered parts. The stage requires a nonempty `chat.reply`. The turn adapter requires exactly one reply and retains its source and template references. |
| [`session_export`](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/memory/cases/session_export) · `memory.node` | `reply` → `session` | Checks which delivered reply and producer chain license a reusable artifact. Exports eligible `session.artifact` wires and any supported `session.required_unit` wires, such as a protected recipient header or a required request sentence. An explicit boundary can mark the end of the older context. Other replies may export nothing. |

The first four stages, effect verification and session export are advisory in the declared stage inventory. A conditional evidence requirement still applies to an eligible input, and an interrupted stage is different from a quiescent stage with empty output. The scheduler, rule stratum, evidence requirement and public answer each have distinct checks. [Transformation contracts](circuit-transformations.md) · [Stage evaluation](evaluation.md)

## Binding incomplete requests and carrying evidence

The current rules fill particular missing roles when their own evidence is sufficient. Explicit words, syntax edges, literal intervals and supplied passages can bind roles within a supported request. A factual reference such as “its” can bind to a uniquely licensed description focus in the selected prior frame when its lexical occurrence and grammatical site are verified. In-turn mention rules can record possible antecedents and their scope. The interpreter can expose `bound`, `ambiguous`, `candidate_only`, `no_candidate`, or `unassessed` resolution evidence for the supported reference forms. [Factual reference trace](semantic-stage.md#how-its-reaches-a-capital-lookup) · [Reference rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-semantics/reference.sop) · [Resolution outcomes](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-semantics/resolution-state.sop)

A supported “And …?” or “What about …?” fragment can bind a new nominal subject to the prior focus relation. An artifact revision can bind a unique matching artifact in the selected frame and preserve its protected units. For documents, the goal retains explicit audience, body or communicative-act evidence when available. Missing content, unsupported tone, ambiguous audience and unbound scope can produce `plan.document_hole` wires. Document refinement requires the corresponding readiness proof. [Follow-up rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/followup.sop) · [Document grounding](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/document.sop) · [Artifact continuity](semantic-stage.md#what-crosses-a-turn-boundary)

The runtime's recovery scope is limited to these declared forms and installed lexical, factual and method lookups. Partial goal representations and diagnostics depend on the task family. General joint completion, persistent task state, open-ended goal decomposition, and a universal clarification-last controller are proposals in the [refactoring plan](https://github.com/ml-circuits-research/sop-to-action/blob/main/refactory_plan.md).

## Conversation history and active context

The session adapter commits one event per completed turn, including turns whose carry frame is empty. A frame can contain a sourced factual focus, an exported artifact and the required units linked to that artifact. The adapter qualifies their addresses by the producing turn, rewrites references within the frame together, and checks that the exported graph is closed. Failed or interrupted turns leave the latest committed event intact. [Carry-frame implementation](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/memory/src/session-frame.mjs) · [Turn adapter](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/program.mjs)

The history policy selects the newest eligible frame strictly after the latest recorded boundary. An unrelated calculation can complete without focus or artifact exports and leave the older frame in scope. A new eligible export supplies the next focus or artifact. A linked lookup or unavailable drafting reply with a new grounded goal and no carry evidence can publish a boundary. A completed blank unsupported turn also publishes a boundary. Later retrieval stays after that turn. Each retrieval preserves the members of one frame. [History policy](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/session-history.sop) · [Boundary rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/session-export/history.sop)

For a nonadjacent frame, `session.history_view` identifies the original source turn, current turn and exact carried member addresses. Semantic and planning rules check history membership and chronology before allowing a reference to an older member. The member's original turn and original rendered unit provenance remain intact. The latest eligible description can, for example, bind “its” in a new property request after unrelated turns. The later lookup still needs its own sourced result. [Availability rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/session-history/availability.sop) · [Delayed reference and topic tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/followup-grounding.test.mjs)

An anonymous session uses isolated in-memory history. For a named session, the application can use a separate SQLite history file. The CLI takes `--session ID` and `--history-db FILE` together. Reusing the name and path on another invocation resumes its turn sequence and eligible frame. The file stores the typed export events, including the delivered text in exported artifacts. The SQLite knowledge pack remains a separate source database. History evidence selects the available frame. Interpreting an arbitrary older artifact or tracking a user's general preferences requires additional contracts. [CLI session options](https://github.com/ml-circuits-research/sop-to-action/blob/main/demo-chat/README.md) · [History providers](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/memory/src/history.mjs)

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

The standalone discourse experiment uses optional rule and context worlds. Its primary preset reads an aligned fragment or exact lexeme, its composition preset uses the complete written source, and its composite preset preserves the reader witness when available. The semantic experiment can run on the shared stage signature. The historical end-to-end replay explicitly selects a preset to load the matching worlds in the downstream stages. [Discourse experiment](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/semantics/eval/standalone-discourse-transfer)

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

Separate signals report the direct capital predicate and the indexed lookup method. The conformance test removes the example for the graph lookup and checks that this valid output still passes on the required and forbidden conditions. It also checks rejection when a forbidden step appears or the required role binds to the wrong goal. [Capital case and other refinement fixtures](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/planning/cases/plan_refinement) · [Conformance test](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/test/stage-cases.test.mjs)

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
