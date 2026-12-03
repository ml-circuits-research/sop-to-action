# A4 native planning refinement

A3 input identity: {"kind":"official","pool":"mtbench","a3Fixture":"mtbench-0036-02.md","a3FixtureDigest":"a24cbaaf02a6f79be42c204d0bcdfa8166ea116573956a7b844a0ac99b09e62d","a3Digest":"57903cc1184db1a20c535ef6836d3639f0fa5589d149e36d65078aad90caeecf"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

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
```

## Result

Refine open A3 obligations only when the typed input licenses the method. Keep incomplete or ambiguous obligations pending, preserve original dependencies, and grant no authorization to execute or answer.
