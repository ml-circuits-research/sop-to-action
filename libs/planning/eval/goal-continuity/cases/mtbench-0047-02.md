# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0047-02.md","promptDigest":"965979944ddb46bf40b8418e4fdd03b23e0f60b59bca1cc4c251c42fd135d3ae","sourceDigest":"cba908db22442743eca70dfab4f0dba7edd8be70ad9b1d3de7dea32e0a2c5fbd"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.clause form=fragment modifier="How"
@x1 syntax.relation marker="about" from=$x0 to=$x2
@x2 syntax.clause form=nonfinite verb="finding" complement=$x3
@x3 syntax.nominal dependent="the" dependent="top" dependent="2" dependent="most" dependent="occurring" head="elements"
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.d265cf81d3ef83161f2c5276 sem.interpretation_outcome turn=$syntax.turn.1 status=no_licensed_goal syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 clause=$x0 clause=$x2 reason=no_independent_request_form
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
