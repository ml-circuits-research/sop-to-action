# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0028-01.md","promptDigest":"034f7bf4e9b2cf714a71eb141bc7383ec4d617401140cbc15fe8a80eb672cea6","sourceDigest":"131b56c2ddf962a7921f9b8d38297b219adb9fcddc1be7b10d6abb5bd6b24304"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.nominal dependent="Which" head="word"
@x1 syntax.clause form=interrogative auxiliary="does" negation="not" verb="belong" complement=$x0
@x2 syntax.relation marker="with" from=$x1 to=$x3
@x3 syntax.nominal dependent="the" head="others"
@x4 syntax.clause form=imperative discourse="tyre" verb="steering" complement=$x8
@x5 syntax.nominal head="wheel"
@x6 syntax.nominal head="car"
@x7 syntax.nominal head="engine"
@x8 syntax.coordination conjunct=$x5 conjunct=$x6 conjunct=$x7
@official.current dialogue.current position=1 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.c99fe564bee1599031d5f112 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x1 form=interrogative observed_verb="belong" illocution=unknown
@gr.fe6ee4dae60e54b9edd72e10 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x4 form=imperative observed_verb="steering" illocution=unknown
@gr.12b9d51264d6d61555016f30 sem.request_goal candidate=$gr.c99fe564bee1599031d5f112 turn=$syntax.turn.1 clause=$x1
@gr.afaa29f54dfe6c80f09ab09a sem.request_goal candidate=$gr.fe6ee4dae60e54b9edd72e10 turn=$syntax.turn.1 clause=$x4
@gr.73b3a22d9608b9272117b978 sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.12b9d51264d6d61555016f30 goal=$gr.afaa29f54dfe6c80f09ab09a
@gr.673639cb5e0e45c2769a0750 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 clause=$x1 clause=$x4 goal=$gr.12b9d51264d6d61555016f30 goal=$gr.afaa29f54dfe6c80f09ab09a goal_group=$gr.73b3a22d9608b9272117b978
@information.which lex.information_form lead="which" site=head site=dependent kind=selection
@gr.a1418a311d01551d3792c524 sem.information_demand goal=$gr.12b9d51264d6d61555016f30 clause=$x1 scope=matrix port=complement site=dependent owner=$x0 lexeme=$information.which kind=selection status=candidate
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
