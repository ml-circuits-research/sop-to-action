# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0037-02.md","promptDigest":"7accd49d67fd7d9142b5e52225ddf357fa9c18baa17577eb8b41f2e967f04433","sourceDigest":"1347951ee9b0dad100561d412e5ba811d9fdb80c2675227f66c8113ccc090386"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=fragment modifier="about" complement=$x0
@x2 syntax.clause form=fragment discourse="|" complement=$x3
@x3 syntax.nominal head="x + 10| < 5"
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.c855c85383ed91fd038f318d sem.interpretation_outcome turn=$syntax.turn.1 status=no_licensed_goal syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 clause=$x1 clause=$x2 reason=no_independent_request_form
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
