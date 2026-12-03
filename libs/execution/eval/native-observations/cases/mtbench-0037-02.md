# A6 native observations

A5 input identity: {"kind":"official","a5Fixture":"mtbench-0037-02.md","a5FixtureDigest":"9f7798aa543c8caa66421ffe9238b78d53b70ba15c951099740f9aed81c4e44b","a5CircuitDigest":"878eb2c6d63ddc17196e9b05ecb17a3c27ce58d3f07aa5e59403be6cb21ddfc7","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=fragment modifier="about" complement=$x0
@x2 syntax.clause form=fragment discourse="|" complement=$x3
@x3 syntax.nominal head="x + 10| < 5"
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.c855c85383ed91fd038f318d sem.interpretation_outcome turn=$syntax.turn.1 status=no_licensed_goal syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 clause=$x1 clause=$x2 reason=no_independent_request_form
@gr.2a949d06009cf47b82ea5454 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.c855c85383ed91fd038f318d status=no_licensed_goal reason=no_independent_request_form
@gr.b85b1260f0ee36539476c5aa plan.refinement_receipt preservation=$gr.2a949d06009cf47b82ea5454 turn=$syntax.turn.1 status=no_licensed_goal
@gr.0b5f4b14f0189663b4c7f40d lower.lowering_receipt refinement=$gr.b85b1260f0ee36539476c5aa turn=$syntax.turn.1 status=no_licensed_goal
```

## Result

Project the exact originally captured edge values to each local invocation’s candidate-evidence destination. Preserve pending and missing inputs. Report no final answer, external action, or new fact.
