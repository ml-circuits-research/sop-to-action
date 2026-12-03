# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0005-02.md","promptDigest":"c105a0b9dec6ae58aff414ea423348873e74c805d7261c195d481fb99a07239f","sourceDigest":"a407ac7de1a397ceb3c03eed2f5e48fd86150e7463f512b2aa5938766e6eb8c1"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.clause form=imperative verb="Revise" complement=$x1
@x1 syntax.nominal dependent="your" dependent="previous" head="response"
@x2 syntax.coordination conjunction="and" conjunct=$x0 conjunct=$x3
@x3 syntax.clause form=nonfinite verb="incorporate" complement=$x4
@x4 syntax.nominal dependent="an" head="allusion"
@x5 syntax.relation marker="to" from=$x3 to=$x6
@x6 syntax.nominal dependent="a" dependent="famous" head="work"
@x7 syntax.relation marker="of" from=$x6 to=$x9
@x8 syntax.nominal head="literature"
@x9 syntax.coordination conjunction="or" conjunct=$x8 conjunct=$x10
@x10 syntax.nominal dependent="historical" head="event"
@x11 syntax.relation attachment=ambiguous marker="in" from=$x3 to=$x12
@x12 syntax.nominal dependent="each" head="sentence"
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.ad5bfc1eb30070247f00137c sem.coordinated_goal_candidate turn=$syntax.turn.1 current=$official.current coordination=$x2 request_form_clause=$x0 matrix_form_clause=$x0 scoped_clause=$x0 scoped_clause=$x3 status=partial illocution=unknown activation=unresolved
@gr.f9193b9987dc2570c1aa9426 sem.request_goal candidate=$gr.ad5bfc1eb30070247f00137c turn=$syntax.turn.1 coordination=$x2
@gr.d3ce8b0d09aa46cf67dd2656 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x10 syntax=$x11 syntax=$x12 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 syntax=$x9 clause=$x0 clause=$x3 goal=$gr.f9193b9987dc2570c1aa9426
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
