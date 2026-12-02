# Circuit transformation contracts

A translation method is SOP knowledge describing how to replace an obligation in one circuit with a connected fragment in the next schema. Executing the fragment must satisfy the original obligation under the same effective constraints, or produce a typed outcome explaining what is missing. Method selection and action execution are separate decisions. Selecting a retrieval action establishes a plan. The source records appear when the action runs.

## What executes today

A `wire.stage` declares the readable and writable types, stage dependencies, rule world and default preferences. A `graph.rule` joins typed patterns through shared variables in `when`, checks `unless` against the visible circuit, and emits, updates or consumes wires. Multiple `emit` fields can construct one fragment. An `as=?name` binding assigns a generated wire ID that a later output can reference, for example with `ref.input=?name`. The interpreter records the rule, matched wire IDs and changes. Rule firings and scheduler waves have separate budgets. [Stage declarations](../knowledge/stages/program.sop) · [Rule schema](../knowledge/schema/execution/rule.sop) · [Executable fragment and replay tests](../test/wire-executor.test.mjs)

The live refinement stage reads `plan.goal` and `plan.method` and emits a `plan.step`. Its rule is:

```sop
@refine.lookup graph.rule when="plan.goal id=?goal label=?label relation=?relation" when="plan.method id=?method operation=?operation limit=?limit" unless="plan.goal different.id=?goal" unless="plan.method different.id=?method" emit="plan.step ref.goal=?goal ref.method=?method operation=?operation string.label=?label relation=?relation limit=?limit"
```

The two `when` clauses bind the goal's label and relation and the method's operation and limit. Each `unless` rejects the match if another wire of that type has a different ID. The emitted step points to both originals using `ref.goal` and `ref.method`. The default method sets `operation=lookup` and `limit=8`. Lowering emits a `tool.lookup`, and the native `indexed_lookup` primitive runs it in the next stage. [Live refinement rule](../knowledge/stages/plan-refinement/rules.sop) · [Stage defaults](../knowledge/preferences/defaults/plan-refinement.sop) · [Lowering rules](../knowledge/stages/plan-to-tool/rules.sop) · [Native execution](../src/runtime/program.mjs)

The stage executor supports an optional policy that receives blockage diagnostics and can emit recovery work within the repair budget. In the executor test, a declared policy supplies a missing input and the blocked node then completes. The installed chat stages use the lookup path above. [Declared policy test](../test/wire-executor.test.mjs#L99) · [Installed stages](../knowledge/stages/program.sop)

## Planned method selection and repair

The following contract describes how to extend refinement to compare eligible methods and recover from blockers by changing methods. Today a second visible method prevents the refinement rule from firing. The action tool design supplies candidate operation contracts and example target circuits for a future compiler. [Target circuits](action-tool-design.md)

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
