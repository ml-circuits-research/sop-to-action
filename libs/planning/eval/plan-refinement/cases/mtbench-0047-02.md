# A4 native planning refinement

A3 input identity: {"kind":"official","pool":"mtbench","a3Fixture":"mtbench-0047-02.md","a3FixtureDigest":"b1beafa88b73ccc27a61359e20b25fa7515775efb5b2953f85a3e253448b1242","a3Digest":"9b3924c738597379392594abce3bc8fc335c818fecad985012adf79d13935edb"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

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
```

## Result

Refine open A3 obligations only when the typed input licenses the method. Keep incomplete or ambiguous obligations pending, preserve original dependencies, and grant no authorization to execute or answer.
