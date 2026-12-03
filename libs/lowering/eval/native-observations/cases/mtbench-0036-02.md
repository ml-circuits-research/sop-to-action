# A5 native observation lowering

A4 input identity: {"kind":"official","a4Fixture":"mtbench-0036-02.md","a4FixtureDigest":"90b3c1cec9e34094c5c95810710d7ce199f43de2794b22d8da5e762e12c97d77","a4CircuitDigest":"3992fabefe3512803ff90ee92b27c172ce235889951e194b21794b8db0463431","pool":"mtbench"}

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
```

## Result

Preserve the original refinement and pending dispositions. Lower supported observed relation reads to pure local candidate-evidence invocations with exact native witnesses and a scoped destination. The projection creates no executed operation, result value, answer, or authorization.
