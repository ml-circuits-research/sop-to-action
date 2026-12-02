# Circuit transformation contracts

A translation method is SOP knowledge describing how to replace an obligation in one circuit with a connected fragment in the next schema. Executing the fragment must satisfy the original obligation under the same effective constraints, or produce a typed outcome explaining what is missing. Method selection and action execution are separate decisions. Selecting a retrieval action establishes a plan. The source records appear when the action runs.

## What executes today

A `wire.stage` declares the readable and writable types, stage dependencies, rule world and default preferences. A `graph.rule` joins typed patterns through shared variables in `when`, checks `unless` against the visible circuit, and emits, updates or consumes wires. Multiple `emit` fields can construct one fragment. An `as=?name` binding assigns a generated wire ID that another output can reference using `ref.input=?name`. During execution the interpreter records the rule, matched wire IDs and changes. The scheduler executes ready nodes in waves. The matcher and scheduler have distinct firing and wave budgets. [Stage declarations](../knowledge/stages/program.sop) · [Rule schema](../knowledge/schema/execution/rule.sop) · [Executable fragment and replay tests](../test/wire-executor.test.mjs)

The live refinement rule requires one goal and one method in the visible circuit. Adding a second method prevents that rule from firing. The sole lookup method has no declared comparison with another method. The action design supplies candidate operation contracts and example target circuits. A general compiler that selects a method and generates those examples remains to be implemented. [Current refinement rule](../knowledge/stages/plan-refinement/rules.sop) · [Current defaults](../knowledge/preferences/defaults/plan-refinement.sop) · [Target circuits](action-tool-design.md)

## Form to use for new methods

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

## Learning candidate rewrites from examples

For an observed stage transition, align the two circuits using typed ports, artifact references and firing witnesses. Keep the changed subgraph and the inputs it depended on. Across successful transitions, replace varying entity IDs and values with variables while retaining shared role and reference constraints. Use failed or contrasting cases to test the resulting guards. This yields a candidate SOP rule. Recorded traces of the current runtime alone can only demonstrate behavior it already executes. [Graph transformation rule inference](https://arxiv.org/abs/2404.02692)

For a new capability with a checkable result, search offline for short, well-typed action circuits, execute each in a fixture world, and retain those that satisfy an independent oracle. Competing circuits may agree on every observed answer. Change one operand, preference, or source fact at a time and recompute the expected result. Keep surviving alternatives explicit until the observations distinguish them. Prefer compact rules that transfer across held-out tasks and penalize false activations. Raw dialogue supplies realistic inputs. User corrections, reference answers and independently specified checks provide different strengths of evidence for the intended behavior. [Programs consistent with observed answers](https://arxiv.org/abs/1606.06900)

A read-only sanity check used single-valued Wikidata birthplace examples generated from the installed graph. The hypothesis space contained a constant answer and single-forward-predicate lookups. Both the constant and the birthplace lookup fit the first entity (Q42). A second entity with a different birthplace eliminated the constant. On 100 further distinct subjects with a single recorded birthplace, the lookup reproduced all 100 stored answers and the constant reproduced zero. This illustrates identification within a deliberately small language, given entity/answer pairs. It does not measure language understanding, independent factual accuracy or general plan induction. Production promotion needs separate tests of the triggering request, neighboring intents, argument bindings, missing evidence and held-out wording.
