# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0035-01.md","promptDigest":"64c35abdb84e9ba809122fd3ca60e5478cfdd36a6c6642a8ed951c3539ccfb32","sourceDigest":"7e18a8988bbd09e4235df4f0254b9a4b46d24cdac122b4f8d4874a176c4563b2"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.nominal dependent="Some" head="people"
@x1 syntax.clause form=declarative verb="got" subject=$x0
@x2 syntax.relation marker="on" from=$x1 to=$x3
@x3 syntax.nominal dependent="a" head="bus"
@x4 syntax.relation marker="at" from=$x1 to=$x5
@x5 syntax.nominal dependent="the" head="terminal"
@x6 syntax.relation marker="At" from=$x11 to=$x7
@x7 syntax.nominal dependent="the" dependent="first" dependent="bus" head="stop"
@x8 syntax.nominal head="half"
@x9 syntax.relation marker="of" from=$x8 to=$x10
@x10 syntax.nominal dependent="the" head="people"
@x11 syntax.clause form=interrogative verb="got" modifier="down" subject=$x8
@x12 syntax.coordination conjunction="and" conjunct=$x11 conjunct=$x14
@x13 syntax.nominal dependent="4" dependent="more" head="people"
@x14 syntax.clause form=declarative verb="got" modifier="in" subject=$x13
@x15 syntax.clause form=declarative modifier="Then" modifier="down" verb="got" subject=$x18
@x16 syntax.relation marker="at" from=$x15 to=$x17
@x17 syntax.nominal dependent="the" dependent="second" dependent="bus" head="stop"
@x18 syntax.nominal dependent="6" head="people"
@x19 syntax.coordination conjunction="and" conjunct=$x15 conjunct=$x21
@x20 syntax.nominal head="8" dependent="more"
@x21 syntax.clause form=declarative verb="got" modifier="in" subject=$x20
@x22 syntax.relation marker="If" from=$x33 to=$x24
@x23 syntax.nominal head="there"
@x24 syntax.clause form=declarative verb="were" subject=$x23 complement=$x25
@x25 syntax.nominal dependent="a" head="total"
@x26 syntax.relation marker="of" from=$x25 to=$x27
@x27 syntax.nominal dependent="25" head="people"
@x29 syntax.clause form=nonfinite verb="heading"
@x30 syntax.relation marker="to" from=$x29 to=$x31
@x31 syntax.nominal dependent="the" dependent="third" head="stop"
@x32 syntax.nominal dependent="how" dependent="many" head="people"
@x33 syntax.clause form=interrogative verb="got" subject=$x32
@x34 syntax.relation marker="on" from=$x33 to=$x35
@x35 syntax.nominal dependent="the" head="bus"
@x36 syntax.relation marker="at" from=$x33 to=$x37
@x37 syntax.nominal dependent="the" head="terminal"
@x28 syntax.relation from=$x25 to=$x29
@official.current dialogue.current position=1 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.03738391fb7d1906578d716c sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x33 form=interrogative observed_verb="got" illocution=unknown unresolved_clause=$x24 dependent_relation=$x22
@gr.8ae95475f3a969a24e28f65a sem.coordinated_goal_candidate turn=$syntax.turn.1 current=$official.current coordination=$x12 request_form_clause=$x11 matrix_form_clause=$x11 scoped_clause=$x11 scoped_clause=$x14 coordination_relation=$x9 status=partial illocution=unknown activation=unresolved
@gr.96f54ff14c92a2ad4c2e037f sem.request_goal candidate=$gr.8ae95475f3a969a24e28f65a turn=$syntax.turn.1 coordination=$x12
@gr.bdc96349ce2f3a59db0944e9 sem.request_goal candidate=$gr.03738391fb7d1906578d716c turn=$syntax.turn.1 clause=$x33
@gr.00eb84adcedd1459fddcef03 sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.96f54ff14c92a2ad4c2e037f goal=$gr.bdc96349ce2f3a59db0944e9 unattached_clause=$x1 unattached_clause=$x15 unattached_clause=$x21 unattached_clause=$x29
@gr.3d7f77cdad5604770eff048b sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x10 syntax=$x11 syntax=$x12 syntax=$x13 syntax=$x14 syntax=$x15 syntax=$x16 syntax=$x17 syntax=$x18 syntax=$x19 syntax=$x2 syntax=$x20 syntax=$x21 syntax=$x22 syntax=$x23 syntax=$x24 syntax=$x25 syntax=$x26 syntax=$x27 syntax=$x28 syntax=$x29 syntax=$x3 syntax=$x30 syntax=$x31 syntax=$x32 syntax=$x33 syntax=$x34 syntax=$x35 syntax=$x36 syntax=$x37 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 syntax=$x9 clause=$x1 clause=$x11 clause=$x14 clause=$x15 clause=$x21 clause=$x24 clause=$x29 clause=$x33 goal=$gr.96f54ff14c92a2ad4c2e037f goal=$gr.bdc96349ce2f3a59db0944e9 goal_group=$gr.00eb84adcedd1459fddcef03
@information.how_many lex.information_form lead="how" tail="many" site=dependent site=modifier kind=quantity
@gr.053d9501dac5dc331b8fbcb4 sem.information_demand goal=$gr.bdc96349ce2f3a59db0944e9 clause=$x33 scope=matrix port=subject site=dependent owner=$x32 lexeme=$information.how_many kind=quantity status=candidate
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
