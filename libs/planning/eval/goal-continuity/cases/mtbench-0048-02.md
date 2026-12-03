# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0048-02.md","promptDigest":"c3414a7fa3b9750473b5a2522ea7a3d03b5a3ad3d9ed4d83b629c500b082f668","sourceDigest":"176abb1c592504674fa3cfcf2607706d2f835bc3b720df21dfb5d75e8d52093e"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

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
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
