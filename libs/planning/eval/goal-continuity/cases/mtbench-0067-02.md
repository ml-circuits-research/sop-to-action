# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0067-02.md","promptDigest":"785d9831107548fd5cdccea980470e924674e2dfbc3a5cbc1df8d700bba2e625","sourceDigest":"2e7e0aac7bf1d72420497bf74a2c01cab3e08a1602ac86944d4e739f769c3642"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="are" complement=$x0 subject=$x3
@x2 syntax.nominal dependent="the" dependent="key" head="disadvantages"
@x3 syntax.coordination conjunction="or" conjunct=$x2 conjunct=$x4
@x4 syntax.nominal head="flaws"
@x5 syntax.relation marker="of" from=$x3 to=$x6
@x6 syntax.nominal dependent="your" head="solution"
@x7 syntax.clause form=imperative discourse="Please" verb="perform" complement=$x8
@x8 syntax.nominal head="calculations"
@x9 syntax.coordination conjunction="and" conjunct=$x7 conjunct=$x10
@x10 syntax.clause form=imperative verb="use" complement=$x11
@x11 syntax.nominal head="numbers"
@x12 syntax.relation marker="to" from=$x10 to=$x13
@x13 syntax.clause form=nonfinite verb="illustrate" complement=$x14
@x14 syntax.nominal head="them"
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.84031d4cfc5ec3d8e0b0fb1c sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x1 form=interrogative observed_verb="are" illocution=unknown
@gr.ed59b07216eede7db4801ea6 sem.coordinated_goal_candidate turn=$syntax.turn.1 current=$official.current coordination=$x9 request_form_clause=$x10 request_form_clause=$x7 matrix_form_clause=$x10 matrix_form_clause=$x7 scoped_clause=$x10 scoped_clause=$x13 scoped_clause=$x7 dependent_relation=$x12 status=partial illocution=unknown activation=unresolved
@gr.459cb8509ce03eea0d41aced sem.request_goal candidate=$gr.ed59b07216eede7db4801ea6 turn=$syntax.turn.1 coordination=$x9
@gr.70cda1a7ae04fc1d36b5b451 sem.request_goal candidate=$gr.84031d4cfc5ec3d8e0b0fb1c turn=$syntax.turn.1 clause=$x1
@gr.b5ed8bd6e09e14a71d93dd80 sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.459cb8509ce03eea0d41aced goal=$gr.70cda1a7ae04fc1d36b5b451
@gr.c09378b2a9829004263600ec sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x10 syntax=$x11 syntax=$x12 syntax=$x13 syntax=$x14 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 syntax=$x9 clause=$x1 clause=$x10 clause=$x13 clause=$x7 goal=$gr.459cb8509ce03eea0d41aced goal=$gr.70cda1a7ae04fc1d36b5b451 goal_group=$gr.b5ed8bd6e09e14a71d93dd80
@information.what lex.information_form lead="what" site=head site=dependent kind=value
@gr.88de5ac2e3592090e8590f48 sem.information_demand goal=$gr.70cda1a7ae04fc1d36b5b451 clause=$x1 scope=matrix port=complement site=head owner=$x0 lexeme=$information.what kind=value status=candidate
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
