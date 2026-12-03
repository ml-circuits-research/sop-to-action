# A5 native observation lowering

A4 input identity: {"kind":"official","a4Fixture":"mtbench-0037-02.md","a4FixtureDigest":"666d828835fcee3b5f8bf765d427f9423b0d801254cbbe1ce39cf6e87169073b","a4CircuitDigest":"73a0eb3c6c98ad1188e6198b750b6be93047d26ee614d223aec9cfe0fecb6683","pool":"mtbench"}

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
```

## Result

Preserve the original refinement and pending dispositions. Lower supported observed relation reads to pure local candidate-evidence invocations with exact native witnesses and a scoped destination. The projection creates no executed operation, result value, answer, or authorization.
