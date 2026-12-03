# Circuit transformation contracts

A translation method is SOP knowledge describing how to replace an obligation in one circuit with a connected fragment in the next schema. Executing the fragment must satisfy the original obligation under the same effective constraints, or produce a typed outcome explaining what is missing. Method selection and action execution are separate decisions. Selecting a retrieval action establishes a plan. The source records appear when the action runs.

The working theories connect these contracts to discourse continuity, target legality, hierarchical planning and learning from verified traces. [Working theories](working-theories.md)

## What executes today

A `wire.stage` declares the readable and writable types, stage dependencies, rule world and default preferences. A `graph.rule` joins typed patterns through shared variables in `when`, checks `unless` against the visible circuit, and emits, updates or consumes wires. Multiple `emit` fields can construct one fragment. An `as=?name` binding assigns a generated wire ID that a later output can reference, for example with `ref.input=?name`. The interpreter records the rule, matched wire IDs and changes. Rule firings and scheduler waves have separate budgets. [Stage declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop) · [Rule schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/execution/rule.sop) · [Executable fragment and replay tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/wire-executor.test.mjs)

Refinement first asks which methods apply. For a lookup with a matching relation, the installed SOP rule records a candidate and its owning goal.

```sop
@refine.scoped_lookup graph.rule
  when="plan.goal id=?goal relation=?relation count.criterion=0 count.property_source=0"
  when="plan.method id=?method operation=lookup relation=?relation"
  emit="plan.method_candidate ref.goal=?goal ref.method=?method tier=scoped"
```

A second rule admits the unscoped lookup. For an explicit graph criterion, eligibility requires a scoped graph method with a predicate and a subject namespace. After admission, all candidates use the same choice rules. The installed `plan.method_preference` gives the scoped tier priority over the default tier. For each competing pair on the same goal, a dominance wire references both candidates and the preference. An undominated candidate becomes a survivor. A unique survivor on a single requested goal produces a selection. Expansion uses this selection to build the lookup step or the ordered pair of steps.

Keep the goal and methods fixed and reverse the preference. The generic method then wins and supplies its own result limit. Remove the preference and both candidates survive. Supply opposing preferences and each candidate is dominated. Both unresolved cases leave the public step circuit empty. The internal candidate and dominance evidence distinguishes them in the firing trace. The current tier vocabulary is scoped/default. Direct pairwise comparison is bounded by the stage firing budget. [Live rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/plan-refinement/rules.sop) · [Installed preference](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/plan-refinement.sop) · [Method tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/method-selection.test.mjs)

The stage executor supports an optional policy that receives blockage diagnostics and can emit recovery work within the repair budget. In the executor test, a declared policy supplies a missing input and the blocked node then completes. The installed story planner uses bounded state search and replay verification. [Declared policy test](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/wire-executor.test.mjs#L99) · [Installed stages](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop)

## Identity and shared context across interpreters

Independent stage interpreters can load the same SOP rule and reconstruct a proof from the original circuit. Automatically generated addresses include the named interpreter stage as well as the rule, bindings and output position. This keeps semantic witnesses and independently rechecked planning witnesses distinct in the same runtime graph. Explicit references and update targets retain their original identity. The standalone unscoped graph API keeps its deterministic addressing. Replay records the actual produced addresses. A two-stage test executes the same rules twice, retains both proofs, checks each exported reference and replays the second stage exactly.

Stages can also declare the same immutable context world independently. Runtime context composition shares identical definitions at the same address and rejects conflicting definitions. Repeated-slot order remains significant, while attribute-key order does not affect equality. Existing input-address duplicates are rejected. Context merging does not choose between policies, change a user's preference or interpret a request. SOP rules and their declared scopes retain those responsibilities. [Stage identity test](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/wire-executor.test.mjs) · [Context tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/stage-context.test.mjs)

The numeric `graph.rule.stage` is an internal evaluation stratum inside one named interpreter. Positive dependencies and complete collections must be available before a later stratum tests absence, compares counts or publishes a goal. Adding strata for relation projection and coordination coverage does not add new chat pipeline stages. [Constraint composition](supplied-text.md#projecting-and-composing-nominal-constraints)

The later `effect_verification` is a separate named interpreter. It schedules a generic physical span-map check after native tools have produced their results and before reply rules can consume those checks. A manifest's `optional_output=true` permits empty output on unrelated capabilities; a conditional stage contract still requires a map for a successful reshape result. Trace records preserve this distinction as `optionalOutput`. Evaluation uses the recorded contract and preserves legacy orders for old reports. An interrupted contract remains a structural failure even on an optional-output stage. [Required effects and verification](supplied-text.md#required-effects-from-request-to-verified-result)

## Planning a causal artifact

A graph rule matches one visible circuit and emits its next fragment. State search starts from a declared set of symbols and explores the states reachable by applying actions. For short fiction, the grounded actor binding selects a domain. Within that domain, a problem declares initial symbols and a target, and each action declares the facts it requires, adds, and removes. The planner treats those symbols and actions generically. Story wording is supplied separately by CNL templates. [State-space schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/planning/state-space.sop) · [Fictional problem and action declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/story-world.sop)

SOP rules bind the goal, actor, problem, actions, and search policy to one invocation. The native search finds a shortest applicable action sequence within the action, state, and step bounds. Action priority and then action ID order equally short choices. The plan records each action with its before and after states and a reference to its predecessor. A separate tool replays the ordered steps against the declared initial state and checks the target before exposing the sequence for realization. The trace distinguishes a verified result, an unreachable target, an exhausted bound, and an invalid plan. [Search and replay](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/state-space.mjs)

Changing an action's requirements, effects, or priority can change the plan on the same goal. Taking away a resource can make the traveler choose the ferry, while deleting the only action that establishes a required fact can leave the target unreachable. Mutating the effects after planning causes replay to reject the old plan. These interventions exercise the causal model and its verification directly. [State-space boundary cases](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/stages/state-space-cases.mjs) · [Fiction counterfactual tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/story-world.test.mjs)

## Planned method selection and repair

Record lookup has two selection tiers. Explicit categorical criteria require a unique scoped graph method with a predicate and subject namespace. User and session preference precedence, typed explanations of ties, and trying another method after a blocker are further work. The following contract guides those extensions. [Target circuits](action-tool-design.md)

| Part of the contract | Required meaning |
| --- | --- |
| Goal and input pattern | Identify the result to produce, bind its arguments by typed references, and preserve the originating request or subgoal. A comparison must retain the roles of both operands. |
| Context and eligibility | Declare which session facts, capabilities, active constraints, knowledge evidence and permissions the method reads. An absent match means absence in this visible circuit. Treat a missing world fact as unknown unless the source explicitly supports a negative conclusion. |
| Replacement fragment | Declare typed subgoals or action nodes, their input and output ports, and their shared artifact references. The fragment can fork, join or consist of a single node. Preserve the requested return port, provenance and effective constraints across the boundary. |
| Choice | Generate eligible candidates as data. Hard constraints determine eligibility. SOP preferences rank the survivors within scope. An explicit turn override can shadow a session default and expire after delivery. A meaningful unresolved tie can yield clarification. Record the candidates, decision and reasons. |
| Completion and recovery | Declare what counts as progress and what evidence satisfies the result. Distinguish success, ambiguity, missing evidence, unsupported action and exhausted budget. A repair rule reads the blocker and already attempted method, then proposes an admissible alternative within the remaining budget. |

Use the existing `graph.rule` representation for deterministic structural rewrites. For multi-method refinement, introduce typed SOP declarations for methods, fragment nodes and ports, candidate bindings, and selection outcomes. A generic interpreter can instantiate a selected fragment with fresh internal IDs and the bound inputs. Shared references express dependencies. Reusable fragment definitions, eligibility and preference comparisons belong in stage knowledge. A new native primitive needs a general execution contract and independent tests for its semantics.

## A comparison across the boundaries

1. For “Compare Saturn and Jupiter”, BrainVSS supplies an imperative, a coordination, and two nominals. Grounding matches a declared pair lexeme, binds the two labels in source order, and requests descriptions. A marked second operand, as in “Compare Jupiter with Saturn”, has a separate syntax shape.
2. Method selection runs once for the goal. The expansion emits two independently identified lookup steps and one `plan.pair` referencing those steps in order. Distinct roles are preserved even when both labels are identical.
3. Lowering emits an invocation per step. Both reads can execute in the same wave. If they publish the same source record, identical observations share a canonical wire. Conflicting content for the same identity interrupts the wave.
4. The reply rules join results by the step references in the pair. A `cnl.comparison` carries both results and their statuses through realization. Two found branches yield a found answer. A missing, ambiguous or unavailable branch yields an incomplete answer with wording for each side. Reversing the operands reverses the presented order.

An explicit criterion such as mass needs a grounded property, compatible typed values and an operation that computes the requested relation. The example below the design guide uses graph retrieval and aggregates. Bare comparisons juxtapose indexed descriptions. With a declared categorical criterion, each step instead binds the same outgoing predicate and resolves one subject. The terminal comparison tests object IRIs for equality. A missing or ambiguous side yields INCOMPLETE. A new categorical property of this shape can use the same rules with a new lexeme and method declaration. The planning transfer test introduces continent without changing the interpreter. [Static graph comparison design](action-tools/graph-comparison.sop) · [Executable comparison tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/pair-trace.test.mjs)

## Acceptance for a transformation

Supply an input circuit, the visible context and an expected output pattern. Check wire types, joins, role bindings, inherited constraints, evidence and blockers independently of generated IDs and declaration order. Run a transfer case with different entities, a negative case with one unmet precondition, and an intervention that changes just one operand, evidence item or preference. Replay the firing trace. For methods with alternatives, also check the rejected candidate, tie behavior and the bound on repeated repair. The decisive assertion is whether the resulting action circuit computes the requested relation or transformation on controlled inputs.

See [Learning rules from examples](learning-rules.md) for candidate induction and promotion.

## How development advances across layers

Use the [request typology](action-tool-design.md#request-typology) to select a capability shared by several kinds of request. Use the [production coverage inventory](layer-coverage.md) to see each rule, native binding, output signature and tested case family. For each boundary, keep a reference circuit with explicit roles and evidence. Inspect the earliest boundary that loses an obligation. Extending later layers while the requested operation is already lost makes a successful rendering a misleading signal.

| Boundary | What a positive case has to establish | Counterexamples and interventions |
| --- | --- | --- |
| Syntax → goal and constraints | A grammatical head governs the requested artifact or operand. Each count, source, topic and applicable constraint has its owner. | Change the artifact and domain with the same grammar. Reverse a relation, negate the clause, quote an instruction, or introduce another plausible owner. An unresolved instruction must remain visible as an open limitation. |
| Goal → refined plan | An eligible method covers the goal's required inputs and constraints. Ordered subgoals preserve provenance. | Remove a prerequisite, add a competing eligible method or change the effective preference. An unimplemented method or tie needs a diagnosable outcome. |
| Plan → tool circuit | Each step lowers to a declared invocation with the correct input references and output ports. | Swap independent operands, alter the arity, withhold a required input or introduce a dependency. A lowerer must preserve the meaning of argument order. |
| Tool circuit → result | Topological execution returns evidence or a typed failure for the requested operation. | Mutate one input or source fact. Check which dependent results change. Include a missing relation, conflicting source, invalid operand and exhausted budget where applicable. |
| Result → CNL circuit | Select a template compatible with the actual result, evidence and constraints. | Supply a missing value, competing results or an incomplete branch. A missing result must not select a success template. |
| CNL circuit → delivered text | Each required field is bound, facts and numbers survive rendering, and the reply references its source and template. | Change one slot, repeat a value, vary Unicode and omit a required field. Check the actual text and its evidence. |

These are acceptance questions for development. The coverage inventory distinguishes cases already exercised from open work. Multiple passing wordings with identical syntax provide one kind of evidence. Independent graph shapes, negative controls, interventions and turns sampled outside development test different failure modes. At the dialogue level, report the earliest empty boundary, exact outcomes, scored checks and the unscored denominator together.

The current practice-generator experiment did not pass architectural review. Its numeric recipes embedded executable expressions in JSON strings inside SOP, and request-specific JavaScript decided which recipes to use. The production program has no such binding. A future implementation needs individually addressable, schema-checked method, constraint and operand wires. A planner must show which requirements each candidate covers before lowering to generic execution primitives.

## Compact conditions over a circuit

A wire schema defines the allowed fields and their cardinalities. A graph rule matches a subgraph and connects the matched roles to its outputs. A CNL template renders an already bound result. These three mechanisms have distinct contracts even when each is described informally as a template.

The following selectors are used by the installed program. A named set can change through a SOP data declaration. Integer intervals include both endpoints. Missing scalar values do not match. A count projection can match zero when the field is absent.

```sop
@request.modals graph.value_class member="can" member="could" member="would"
```

```text
when="graph.value_class id=request.modals all.member=?modals"
when="syntax.clause form=interrogative count.auxiliary=1 inside.fold.auxiliary=?modals"
```

The extractive grounding rule uses `range.count.dependent="0 2"` for the number of dependent words on a nominal and checks the actual words separately. A structural property can be established by another SOP rule: `ground.request_text` references the original turn after it passes the nonempty, unquoted-text guard. Several request patterns can then require the same witness. The matcher also supports shared variables across wires, role references, negative evidence and scoped alternatives. These conditions help separate an unbound request or a quoted mention from an executable one. [Value-class schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/execution/rule.sop) · [Request compiler](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/request-ports.sop)

Use `less.last=?first` to test whether a candidate's last ordinal precedes an already bound first ordinal numerically. Both projections must supply one decimal integer of at most 128 digits, with an optional minus sign. The interpreter compares them exactly, including beyond JavaScript's safe integer range. Missing or multi-valued projections do not match. Lexical ordering remains available through `before.`.

### Binding property requests across grammatical forms

“Name the capital of Portugal” and “Could you tell us the capital of Iceland?” compile to the same property lookup with different entity bindings. First, the compiler binds the action and, for a modal request, its addressee. It then matches one object or an ordered recipient and object using the declared request forms. The property rule reads the singular property noun, its attached `of` relation and the owner. The same rule serves the pre-existing copular question form. The schema keeps the addressed participant distinct from the subject of the lookup. One request can introduce several participants without increasing the number of query rules per entity or predicate.

The same request ports admit “Could you define osmosis?” for a `kind_definition` lookup. The request requires a governed term, and a reply needs a matching gloss. In the earlier SQLite replay, the property examples returned Lisbon and Reykjavík and the old definition path returned an indexed description. BrainVSS read “Define photosynthesis.” as a fragment with “Define” inside a nominal. That parse did not establish an action verb. [Request form declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/request-ports.sop) · [Evidence and transfer scores](evaluation.md#directed-property-requests)

### Reusing a structural property

An ordinary artifact request and a story about a named character both need to establish what the topic modifies. Each now consumes the same `ground.artifact_attachment` witness with references to the request, syntax relation and topic. One producer recognizes an explicit link to the directive or its artifact. A second accepts the reader's ambiguous clause attachment when the artifact is its single object and the request has no other participant. This latter condition is insufficient for a dative request with a recipient. The named-character rule separately verifies that the naming clause belongs to the topic. The ordinary rule requires that the request has no additional relation. Both use the shared property while retaining their own obligations. [Artifact rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/artifact.sop) · [Wire contract](wire-reference.md#groundartifact_attachment)


## Exact source-region predicates

The graph interpreter provides two scalar predicates for verifying source geometry without parsing task language in JavaScript. `starts_with.text=?prefix` compares one decoded string literally, including case and UTF-16 code units. `length.text=?extent` binds or compares its UTF-16 extent, matching the offsets used by `turn.lexical_span`. Missing or repeated field values fail these checks; a list binding cannot serve as a scalar prefix. Neither predicate performs normalization, truncation, or regular-expression matching.

A rule can therefore verify a carried prefix using its original turn, `start=0`, a boundary at `end`, `length.text=?end`, and the original turn's `starts_with.text=?prefix`. Native region extraction additionally checks ownership, quote boundaries and admitted trailing spans. The extraction receipt alone does not authorize changing the region text. These predicates supply reusable geometry; SOP policies and rules determine whether a region belongs to the requested operation. [Executable predicate tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/graph-string-boundary.test.mjs)


For a nonzero interval, `matches_slice.text="?start ?end ?text"` compares the original scalar field with the exact UTF-16 substring selected by three already-bound scalar variables. Bounds must be ordered and within the source, and neither endpoint may split a surrogate pair. Missing, repeated or list-valued operands fail. Empty intervals are permitted by this generic operation; a task's SOP schema and rules can require nonempty content. A matching substring alone does not establish that it is the complete argument: consumers must also prove its original owner, allowed region and maximal lexical bounds. [Executable interval tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/graph-slice.test.mjs)


`capture_span.text` applies a constant named-group regular expression to one untransformed scalar field. In addition to each matched string `?expression`, it binds `?expression.start` and `?expression.end` to that group's UTF-16 interval. The indices belong to the exact decoded field that was matched. A consumer must prove how that field maps to the original turn; a verified prefix starting at zero shares its coordinates. Computed fields such as `fold.text` are rejected because normalization can change string length. Repeated field values cannot supply one span, and incompatible existing bindings prevent the match. Scalar-ambiguity metadata also survives collection binding copies. [Capture and binding tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/graph-capture-span.test.mjs)

`all.field.var.NAME` reads the complete ordered values of the attribute named by an already bound variable. Unlike collection projection, it preserves duplicates and source order. SOP proofs can write that inventory through `strings.field`, `atoms.field` or `refs.field`, then compare the current ordered list with the sealed list. An omitted, appended, substituted or reordered value prevents the join. This is a generic field operation used to retain lexical-owner evidence across stages. [Inventory and replay tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/graph-dynamic-inventory.test.mjs)

The matcher indexes already-bound exact IDs and scalar attribute values. It preserves fact order, literal case-insensitive comparisons and virtual-field semantics. Collections and negative guards keep separate indexes over their earlier stratum; they cannot observe later additions. Decoded attribute values and canonical fact keys are cached only for immutable facts within one interpreter call. Replacements receive fresh indexes, and a later call rereads changed inputs. These are interpreter optimizations, with no new application behavior. [Index and snapshot tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/graph-bound-index.test.mjs)
