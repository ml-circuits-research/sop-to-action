# Circuit transformation contracts

A translation method is SOP knowledge describing how to replace an obligation in one circuit with a connected fragment in the next schema. Executing the fragment must satisfy the original obligation under the same effective constraints, or produce a typed outcome explaining what is missing. Method selection and action execution are separate decisions. Selecting a retrieval action establishes a plan. The source records appear when the action runs.

## What executes today

A `wire.stage` declares the readable and writable types, stage dependencies, rule world and default preferences. A `graph.rule` joins typed patterns through shared variables in `when`, checks `unless` against the visible circuit, and emits, updates or consumes wires. Multiple `emit` fields can construct one fragment. An `as=?name` binding assigns a generated wire ID that a later output can reference, for example with `ref.input=?name`. The interpreter records the rule, matched wire IDs and changes. Rule firings and scheduler waves have separate budgets. [Stage declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop) · [Rule schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/execution/rule.sop) · [Executable fragment and replay tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/wire-executor.test.mjs)

The live refinement stage reads a single `plan.goal` and visible `plan.method` declarations. This production rule selects a unique lookup method scoped to the goal's relation.

```sop
@refine.scoped_lookup graph.rule when="plan.goal id=?goal label=?label relation=?relation" when="plan.method id=?method operation=lookup relation=?relation limit=?limit" unless="plan.goal different.id=?goal" unless="plan.method operation=lookup relation=?relation different.id=?method" emit="plan.step ref.goal=?goal ref.method=?method operation=lookup string.label=?label relation=?relation limit=?limit"
```

The two positive patterns bind the goal and a method with the same relation. The negative patterns exclude another goal or another matching lookup method. A companion rule selects a unique unscoped fallback when there is no scoped match. Conflicts in the winning tier emit no step. Wire order never breaks a tie. The delivered default is an unscoped lookup with limit 8. Both rules emit references to the goal and selected method. Lowering binds the step to a `tool.lookup`, which the native indexed lookup executes. [Live refinement rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/plan-refinement/rules.sop) · [Stage defaults](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/plan-refinement.sop) · [Method selection tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/method-selection.test.mjs)

The stage executor supports an optional policy that receives blockage diagnostics and can emit recovery work within the repair budget. In the executor test, a declared policy supplies a missing input and the blocked node then completes. The installed chat stages use the lookup path above. [Declared policy test](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/wire-executor.test.mjs#L99) · [Installed stages](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop)

## Planned method selection and repair

Current selection has two tiers and one executable operation. Multi-input plans, user and session preference precedence, typed explanations of ties, and trying another method after a blocker are further work. The following contract guides those extensions. [Target circuits](action-tool-design.md)

| Part of the contract | Required meaning |
| --- | --- |
| Goal and input pattern | Identify the result to produce, bind its arguments by typed references, and preserve the originating request or subgoal. A comparison must retain the roles of both operands. |
| Context and eligibility | Declare which session facts, capabilities, active constraints, knowledge evidence and permissions the method reads. An absent match means absence in this visible circuit. Treat a missing world fact as unknown unless the source explicitly supports a negative conclusion. |
| Replacement fragment | Declare typed subgoals or action nodes, their input and output ports, and their shared artifact references. The fragment can fork, join or consist of a single node. Preserve the requested return port, provenance and effective constraints across the boundary. |
| Choice | Generate eligible candidates as data. Hard constraints determine eligibility. SOP preferences rank the survivors within scope. An explicit turn override can shadow a session default and expire after delivery. A meaningful unresolved tie can yield clarification. Record the candidates, decision and reasons. |
| Completion and recovery | Declare what counts as progress and what evidence satisfies the result. Distinguish success, ambiguity, missing evidence, unsupported action and exhausted budget. A repair rule reads the blocker and already attempted method, then proposes an admissible alternative within the remaining budget. |

Use the existing `graph.rule` representation for deterministic structural rewrites. For multi-method refinement, introduce typed SOP declarations for methods, fragment nodes and ports, candidate bindings, and selection outcomes. A generic interpreter can instantiate a selected fragment with fresh internal IDs and the bound inputs. Shared references express dependencies. Reusable fragment definitions, eligibility and preference comparisons belong in stage knowledge. A new native primitive needs a general execution contract and independent tests for its semantics.

## A comparison across the boundaries

1. Syntax admission and grounding bind two referents and the requested comparison criterion. An omitted criterion can remain an open slot.
2. Refinement reads the effective criterion, selects an eligible comparison method and creates two evidence subgoals. Both branches inherit the same criterion, units and source constraints.
3. Lowering binds each branch to available retrieval operations. A join action reads both result references. Comparison and rendering depend on the joined result. Independent retrievals can execute in the same wave.
4. The result circuit carries the evidence or blocker for each operand. A missing result must remain distinguishable from a measured zero. A renderer can then explain the available evidence or ask for the missing criterion.

The existing comparison fixture is a proposed target for the lowering boundary. Its structural check verifies connectivity and bindings. A translation test must additionally generate that structure from a goal and context. [Comparison fixture](action-tools/graph-comparison.sop)

## Acceptance for a transformation

Supply an input circuit, the visible context and an expected output pattern. Check wire types, joins, role bindings, inherited constraints, evidence and blockers independently of generated IDs and declaration order. Run a transfer case with different entities, a negative case with one unmet precondition, and an intervention that changes just one operand, evidence item or preference. Replay the firing trace. For methods with alternatives, also check the rejected candidate, tie behavior and the bound on repeated repair. The decisive assertion is whether the resulting action circuit computes the requested relation or transformation on controlled inputs.

See [Learning rules from examples](learning-rules.md) for candidate induction and promotion.
