# Circuit transformation contracts

A translation method is SOP knowledge describing how to replace an obligation in one circuit with a connected fragment in the next schema. Executing the fragment must satisfy the original obligation under the same effective constraints, or produce a typed outcome explaining what is missing. Method selection and action execution are separate decisions. Selecting a retrieval action establishes a plan. The source records appear when the action runs.

## What executes today

A `wire.stage` declares the readable and writable types, stage dependencies, rule world and default preferences. A `graph.rule` joins typed patterns through shared variables in `when`, checks `unless` against the visible circuit, and emits, updates or consumes wires. Multiple `emit` fields can construct one fragment. An `as=?name` binding assigns a generated wire ID that a later output can reference, for example with `ref.input=?name`. The interpreter records the rule, matched wire IDs and changes. Rule firings and scheduler waves have separate budgets. [Stage declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop) · [Rule schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/execution/rule.sop) · [Executable fragment and replay tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/wire-executor.test.mjs)

The live refinement stage reads a single `plan.goal` and visible `plan.method` declarations. This production rule selects a unique lookup method scoped to the goal's relation.

```sop
@refine.scoped_lookup graph.rule when="plan.goal id=?goal relation=?relation count.criterion=0" when="plan.method id=?method operation=lookup relation=?relation" unless="plan.goal different.id=?goal" unless="plan.method operation=lookup relation=?relation different.id=?method" emit="plan.selection ref.goal=?goal ref.method=?method"
```

The two positive patterns bind the goal and a method with the same relation. The negative patterns exclude another goal or another matching lookup method. A companion rule selects a unique unscoped fallback when there is no scoped match. Conflicts in the winning tier emit no step. Wire order never breaks a tie. The delivered default is an unscoped lookup with limit 8. Both selection rules emit an internal `plan.selection` with the goal and method references. A separate expansion rule uses that choice to produce one step for a single label or two steps and a join for a paired goal. Lowering emits a `tool.lookup` per step. [Live refinement rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/plan-refinement/rules.sop) · [Stage defaults](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/plan-refinement.sop) · [Method selection tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/method-selection.test.mjs)

The stage executor supports an optional policy that receives blockage diagnostics and can emit recovery work within the repair budget. In the executor test, a declared policy supplies a missing input and the blocked node then completes. The installed chat stages use the lookup path above. [Declared policy test](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/wire-executor.test.mjs#L99) · [Installed stages](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop)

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
