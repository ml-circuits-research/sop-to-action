# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0036-02.md","promptDigest":"137b452fd25a6e5800ab0f7602e01a3b34878a19468f7086c33b0c0b115265bd","sourceDigest":"be57347fc694e53f44e1801f5bb2a2ba9e2e13f6707911628eb998824b0b32a6"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.nominal dependent="Express" head="z-x"
@x1 syntax.relation marker="in" from=$x0 to=$x2
@x2 syntax.nominal head="y"
@x3 syntax.clause form=fragment complement=$x0
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.e7a3623d993609a05d9d8bdc sem.interpretation_outcome turn=$syntax.turn.1 status=no_licensed_goal syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 clause=$x3 reason=no_independent_request_form
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
