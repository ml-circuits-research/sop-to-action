# A6 native observations

A5 input identity: {"kind":"official","a5Fixture":"mtbench-0047-02.md","a5FixtureDigest":"bbe410715a1eb6970aab65c3573708f02966d394e5a6d20bdadab264fbe393d4","a5CircuitDigest":"0e067582f749af347b2b4194986167d8de4f62e223fed22692bdffbe0f09b372","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.clause form=fragment modifier="How"
@x1 syntax.relation marker="about" from=$x0 to=$x2
@x2 syntax.clause form=nonfinite verb="finding" complement=$x3
@x3 syntax.nominal dependent="the" dependent="top" dependent="2" dependent="most" dependent="occurring" head="elements"
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.d265cf81d3ef83161f2c5276 sem.interpretation_outcome turn=$syntax.turn.1 status=no_licensed_goal syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 clause=$x0 clause=$x2 reason=no_independent_request_form
@gr.f7f52aa3a7b703d4400e4d6f plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.d265cf81d3ef83161f2c5276 status=no_licensed_goal reason=no_independent_request_form
@gr.53cca5906972e21d1435eaf5 plan.refinement_receipt preservation=$gr.f7f52aa3a7b703d4400e4d6f turn=$syntax.turn.1 status=no_licensed_goal
@gr.26583d4d2799f6505bd60716 lower.lowering_receipt refinement=$gr.53cca5906972e21d1435eaf5 turn=$syntax.turn.1 status=no_licensed_goal
```

## Result

Project the exact originally captured edge values to each local invocation’s candidate-evidence destination. Preserve pending and missing inputs. Report no final answer, external action, or new fact.
