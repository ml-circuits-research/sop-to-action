---
title: Working theories for circuit interpretation
---

# Working theories for circuit interpretation

Olivaw needs to answer two different questions about a rewrite. Which entity, operation and constraints did the user mean? Does the proposed target circuit preserve that interpretation when it runs? A stronger type schema can expose missing evidence for either question. A passage can still have two well-typed readings, and a well-typed tool invocation can still read the wrong operand. The first experiments therefore vary the discourse context and the target wiring independently. [Current transformation contract](circuit-transformations.md) · [Semantic schemas and worked traces](semantic-stage.md)

| Priority | Working hypothesis | Test that could disconfirm it |
| --- | --- | --- |
| 1. DisCoCirc | Continuity of an entity across events is a better unit of semantic representation than the most recent name. | The predicted chain merges distinct entities or loses supported references more often than a recency baseline. |
| 2. MLIR dialect conversion | A target-specific legality check can catch meaningful losses after schema validation. | Swapping two valid operands still passes, or an ordinary legal lowering fails merely because provenance remains in scope. |
| 3. HTN planning | A small number of parameterized methods can decompose goals across task families. | A change of entity or of one explicit constraint requires a new method, or a selected primitive plan violates its preconditions. |
| 4. E-graphs | Several demonstrably equivalent pure rewrites can share one search space. | The proposed equivalence changes a required observation, or bounded search costs more than the best verified result warrants. |
| 5. Expert iteration | Search plus an independent verifier can teach a cheaper policy to propose better legal actions. | Ranking gains disappear on a held-out family, a verifier admits wrong outcomes, or search remains just as expensive. |

The priority reflects the current bottleneck. On the 1,021-turn mixed replay, 967 turns produced no plan, including 801 with semantic outputs. Ranking plans has little value on a turn that has yet to produce a grounded candidate. [Measured stage boundaries](evaluation.md#current-context-and-delivery-measurements)

## DisCoCirc and entity continuity

Coecke's DisCoCirc extends the compositional treatment of sentences to text. A wire can carry the changing state of a discourse entity, and a sentence can update several entities and their relations. A diagram can express continued reference after an antecedent has been chosen. Inferring that antecedent from ambiguous text is a separate empirical problem. The model admits different interpretations of the states, including vector-valued ones. [Bob Coecke, *The Mathematics of Text Structure*](https://arxiv.org/abs/1904.03478) · [*Distilling Text into Circuits*](https://arxiv.org/abs/2301.10595)

For Olivaw, keep the **occurrence**, **entity** and **fact about the entity** distinct. In “Describe Uruguay. What is its capital?”, the occurrence of *its* belongs to the second turn. The description focus licenses a reference to Uruguay. The capital edge supplies the answer. In a longer discourse, two assertions may update one entity from independent sources. Two mentions with the same spelling may also concern different entities. A candidate can carry several possible continuations until a grammatical role, evidence or clarification resolves the choice. Record the source, turn, evidence and uncertainty for each proposed continuation. A vector similarity or a VSA representation could shortlist candidates later. Committing an identity still requires inspectable evidence. [Executable capital trace](semantic-stage.md#how-its-reaches-a-capital-lookup)

## MLIR and target legality

MLIR makes the conversion target explicit. An operation may be legal, illegal, or dynamically legal given its types and attributes. Full conversion requires legal target operations throughout the chosen conversion scope. Partial conversion permits some earlier operations to survive. For Olivaw, the boundary to check is the **executable target fragment and its obligations**. Syntax spans, goals and receipts remain available so a later stage can verify provenance. [MLIR dialect conversion](https://mlir.llvm.org/docs/DialectConversion/)

For example, a lookup goal and its target action may both type-check after the action has been connected to the wrong same-type step. A legality rule can follow the actual input reference, ensure that every required step has one applicable invocation, and reject orphan or duplicate actions. At another boundary, output cardinality may legitimately differ: a comparison needs multiple source lookups and a combining operation. Each lowering therefore needs an explicit contract about the observations it preserves. The current runtime uses SOP rules and the Node interpreter. Porting that interpreter to MLIR would be a separate engineering experiment. [Current rule execution and stage boundaries](circuit-transformations.md)

## HTN and goal refinement

In hierarchical task network planning, a method decomposes a compound task into a network of subtasks subject to conditions and ordering constraints. A solution has an executable primitive refinement. Olivaw already represents goals, methods, eligibility, preference and bound steps. A general recursive decomposition search with a proof of coverage for every requested subtask remains a hypothesis. [Erol, Hendler and Nau, *Semantics for Hierarchical Task-Network Planning*](https://www.cs.umd.edu/~nau/papers/erol1994semantics.pdf)

The next experiment would use the same method on several two-entity comparisons. Bind the requested property, decompose into two reads and one comparison, propagate units and the response constraint, and record which subgoal each primitive discharges. Interchange the entities, remove one observation, make the units incompatible, and introduce a competing method. Check goal coverage, operand order, executability and the treatment of ties. Measure held-out transfers per method before considering an external planner.

## E-graphs and verified alternatives

An e-graph groups expressions by equalities and maintains those equivalences under composition. Equality saturation explores a growing set of equivalent expressions. Extraction selects a representative under a cost model. A practical run needs time and size bounds. Applying a rule that asserts a false equality can contaminate the entire equivalence class. Competing entity readings, uncertain facts and plans with different effects therefore require separate representation. [Willsey et al., *egg: Fast and Extensible Equality Saturation*](https://arxiv.org/abs/2004.03082)

Start on a pure fragment such as exact integer arithmetic with a declared domain. Compare a fixed rewrite order to bounded equality saturation using the same laws and independent evaluation. Test zero, negative values and excluded operations, and check both result and required provenance before measuring alternative count, time, memory and extracted cost. An initial cost could count verified primitive calls, with a deterministic tie-break. Learn a ranking only after valid alternatives are frequent enough to measure selection quality. Session updates, web calls and other externally visible effects need explicit semantics before any equational optimization.

## Expert iteration and learning from executions

Expert iteration alternates between a stronger search procedure and a policy trained to generalize its decisions. A learned policy can guide the next search. In AlphaZero, self-play produces training targets from search and game outcomes. For open dialogue, imitation of traces is a starting point. A checker accepting an answer of its own devising can reinforce its own omissions. A verified transition is training evidence within the checker's tested scope. [Anthony, Tian and Barber, *Thinking Fast and Slow with Deep Learning and Tree Search*](https://arxiv.org/abs/1705.08439) · [Silver et al., *Mastering Chess and Shogi by Self-Play*](https://arxiv.org/abs/1712.01815)

Begin offline with deterministic tasks that have independent answers. Freeze conversation families before search. Save the source circuit, proposed rule, matched wires, target circuit, rejected alternatives, verifier version, and actual tool result. Compare the search alone, trace imitation alone, and guided search at equal budgets. Measure verified delivery, false acceptance, missed alternatives and calls to the verifier. A low-cost learner can rank existing SOP rules. New rules still require a schema-valid consequent, independent counterexamples and held-out replay. Existing guard and emission induction fixtures give small baselines for these tests. [Rule learning and compression](learning-rules.md)

## What structure should survive a translation?

Treat structure preservation as a testable contract. Renaming wire addresses should preserve the observable result. Reordering independent wires should preserve ownership and dependencies. A translation of two composable fragments should agree with the composition of their translations **under the same external observations, context, scope and budget**. Shared resources and side effects can invalidate naive composition. The term *functor* would require defined objects, morphisms, identities and composition, together with a demonstration of the relevant laws. The current system makes narrower, executable claims at individual boundaries. Promotion depends on the experimental scores for each mechanism.
