# A6 native observations

A5 input identity: {"kind":"official","a5Fixture":"mtbench-0036-02.md","a5FixtureDigest":"1737304179bbf0b0bbd4f99268162ee7461ffb4d980f554c888373ec904784bb","a5CircuitDigest":"bbc91e6e8470b187e55576bf055b5750b5388d19aed0e34677a80fb19a9d5033","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.nominal dependent="Express" head="z-x"
@x1 syntax.relation marker="in" from=$x0 to=$x2
@x2 syntax.nominal head="y"
@x3 syntax.clause form=fragment complement=$x0
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.e7a3623d993609a05d9d8bdc sem.interpretation_outcome turn=$syntax.turn.1 status=no_licensed_goal syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 clause=$x3 reason=no_independent_request_form
@gr.14334cedef96f52d8cfc7bb0 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.e7a3623d993609a05d9d8bdc status=no_licensed_goal reason=no_independent_request_form
@gr.4bb563cdde8cb7ec5f2b3c65 plan.refinement_receipt preservation=$gr.14334cedef96f52d8cfc7bb0 turn=$syntax.turn.1 status=no_licensed_goal
@gr.3d7b11598bd042a40e6147d7 lower.lowering_receipt refinement=$gr.4bb563cdde8cb7ec5f2b3c65 turn=$syntax.turn.1 status=no_licensed_goal
```

## Result

Project the exact originally captured edge values to each local invocation’s candidate-evidence destination. Preserve pending and missing inputs. Report no final answer, external action, or new fact.
