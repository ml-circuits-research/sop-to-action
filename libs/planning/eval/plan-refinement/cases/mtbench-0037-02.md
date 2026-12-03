# A4 native planning refinement

A3 input identity: {"kind":"official","pool":"mtbench","a3Fixture":"mtbench-0037-02.md","a3FixtureDigest":"bfedae52d3be68135de544a42ec9c754f361f5a0ec15afa89b13686afc817927","a3Digest":"9ed9af24c879641ca77fea766bde9f3104f435d43c0243ca5b8b9811988b5320"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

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
```

## Result

Refine open A3 obligations only when the typed input licenses the method. Keep incomplete or ambiguous obligations pending, preserve original dependencies, and grant no authorization to execute or answer.
