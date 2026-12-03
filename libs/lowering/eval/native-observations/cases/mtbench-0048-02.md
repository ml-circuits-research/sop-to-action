# A5 native observation lowering

A4 input identity: {"kind":"official","a4Fixture":"mtbench-0048-02.md","a4FixtureDigest":"896b7f93953d2e6767543efffd3ba33754ca4e796b3a4ea5deb8d49326e8e2f8","a4CircuitDigest":"84a1454a524a215852199cd897b2ecaecaf245f91d6b2edbfb9983e98624bcc5","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.nominal head="What"
@x1 syntax.relation marker="if" from=$x8 to=$x3
@x2 syntax.nominal dependent="the" head="problem"
@x3 syntax.clause form=declarative verb="changed" subject=$x2
@x4 syntax.relation marker="from" from=$x3 to=$x5
@x5 syntax.nominal dependent="a" dependent="binary" head="tree"
@x6 syntax.relation marker="to" from=$x3 to=$x7
@x7 syntax.nominal dependent="a" dependent="ternary" head="tree"
@x8 syntax.clause form=fragment complement=$x0
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.797668ef8093454da0e06d41 sem.interpretation_outcome turn=$syntax.turn.1 status=no_licensed_goal syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 clause=$x3 clause=$x8 reason=no_independent_request_form
@gr.e3cd0884619b390b1bc12da2 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.797668ef8093454da0e06d41 status=no_licensed_goal reason=no_independent_request_form
@gr.61c7df6c21e34f3e6bc56096 plan.refinement_receipt preservation=$gr.e3cd0884619b390b1bc12da2 turn=$syntax.turn.1 status=no_licensed_goal
```

## Result

Preserve the original refinement and pending dispositions. Lower supported observed relation reads to pure local candidate-evidence invocations with exact native witnesses and a scoped destination. The projection creates no executed operation, result value, answer, or authorization.
