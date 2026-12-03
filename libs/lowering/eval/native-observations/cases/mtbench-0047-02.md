# A5 native observation lowering

A4 input identity: {"kind":"official","a4Fixture":"mtbench-0047-02.md","a4FixtureDigest":"6768b43f9e530640b69fad3afa982acf715fb6c7982154986c262488eaea81cd","a4CircuitDigest":"068e8b01c6c8ad8fee5a29ab435b0f4402fe6e9138e69380a3cf7ac525bc5785","pool":"mtbench"}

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
```

## Result

Preserve the original refinement and pending dispositions. Lower supported observed relation reads to pure local candidate-evidence invocations with exact native witnesses and a scoped destination. The projection creates no executed operation, result value, answer, or authorization.
