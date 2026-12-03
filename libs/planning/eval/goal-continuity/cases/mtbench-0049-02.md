# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0049-02.md","promptDigest":"6e110e1324dbfca883b7469db7fcf430ed02dcd9d3ec544794dd80f9184c21a2","sourceDigest":"557aa7a2d5b4dd5b0558f5a087a9108657a73b23ff08e2af3710498e19074f8f"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.clause form=interrogative auxiliary="Does" verb="exist" subject=$x1 complement=$x2
@x1 syntax.nominal head="there"
@x2 syntax.nominal dependent="an" head="algorithm"
@x3 syntax.relation marker="with" from=$x2 to=$x4
@x4 syntax.nominal dependent="better" dependent="time" head="complexity"
@x5 syntax.relation marker="If" from=$x7 to=$x6
@x6 syntax.clause form=fragment modifier="so"
@x7 syntax.clause form=imperative verb="implement" complement=$x8
@x8 syntax.nominal head="it"
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.1c3e203736dccf8d8d6237ef sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x7 form=imperative observed_verb="implement" illocution=unknown unresolved_clause=$x6 dependent_relation=$x5
@gr.61c05150dc76abbea6f9f29f sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x0 form=interrogative observed_verb="exist" illocution=unknown
@gr.2d787999e3f45c2516176c82 sem.request_goal candidate=$gr.61c05150dc76abbea6f9f29f turn=$syntax.turn.1 clause=$x0
@gr.f97818d29384bfd11b4c7ff5 sem.request_goal candidate=$gr.1c3e203736dccf8d8d6237ef turn=$syntax.turn.1 clause=$x7
@gr.ac728c98ccc6cf3efba677dd sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.2d787999e3f45c2516176c82 goal=$gr.f97818d29384bfd11b4c7ff5
@gr.62fcd252abf0095cbc03c6af sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 clause=$x0 clause=$x6 clause=$x7 goal=$gr.2d787999e3f45c2516176c82 goal=$gr.f97818d29384bfd11b4c7ff5 goal_group=$gr.ac728c98ccc6cf3efba677dd
@participant.frame.1 sem.participant_frame key="mtbench/129/m1" position=1 speaker=user syntax=$participant.frame.1.native.x0 syntax=$participant.frame.1.native.x1 syntax=$participant.frame.1.native.x2 syntax=$participant.frame.1.native.x4 syntax=$participant.frame.1.native.x5 syntax=$participant.frame.1.native.x6 syntax=$participant.frame.1.native.x7 syntax=$participant.frame.1.native.x8 syntax=$participant.frame.1.native.x9 syntax=$participant.frame.1.native.x10 syntax=$participant.frame.1.native.x11 syntax=$participant.frame.1.native.x12 syntax=$participant.frame.1.native.x13 syntax=$participant.frame.1.native.x14 syntax=$participant.frame.1.native.x15 syntax=$participant.frame.1.native.x16 syntax=$participant.frame.1.native.x17 syntax=$participant.frame.1.native.x18 syntax=$participant.frame.1.native.x19 syntax=$participant.frame.1.native.x20 syntax=$participant.frame.1.native.x3
@participant.frame.1.native.x0 syntax.nominal head="You"
@participant.frame.1.native.x1 syntax.clause form=declarative auxiliary="are" verb="given" subject=$participant.frame.1.native.x0 complement=$participant.frame.1.native.x2
@participant.frame.1.native.x2 syntax.nominal head="two"
@participant.frame.1.native.x4 syntax.clause form=nonfinite verb="sorted" complement=$participant.frame.1.native.x5
@participant.frame.1.native.x5 syntax.nominal head="lists"
@participant.frame.1.native.x6 syntax.relation marker="of" from=$participant.frame.1.native.x5 to=$participant.frame.1.native.x8
@participant.frame.1.native.x7 syntax.nominal dependent="size" head="m"
@participant.frame.1.native.x8 syntax.coordination conjunction="and" conjunct=$participant.frame.1.native.x7 conjunct=$participant.frame.1.native.x9
@participant.frame.1.native.x9 syntax.nominal head="n"
@participant.frame.1.native.x10 syntax.clause form=imperative verb="Implement" complement=$participant.frame.1.native.x11
@participant.frame.1.native.x11 syntax.nominal dependent="a" head="function"
@participant.frame.1.native.x12 syntax.relation marker="to" from=$participant.frame.1.native.x10 to=$participant.frame.1.native.x13
@participant.frame.1.native.x13 syntax.clause form=nonfinite verb="find" complement=$participant.frame.1.native.x14
@participant.frame.1.native.x14 syntax.nominal dependent="the" dependent="kth" dependent="smallest" head="element"
@participant.frame.1.native.x15 syntax.relation marker="in" from=$participant.frame.1.native.x14 to=$participant.frame.1.native.x16
@participant.frame.1.native.x16 syntax.nominal dependent="the" head="union"
@participant.frame.1.native.x17 syntax.relation marker="of" from=$participant.frame.1.native.x16 to=$participant.frame.1.native.x18
@participant.frame.1.native.x18 syntax.nominal dependent="the" dependent="two" head="lists"
@participant.frame.1.native.x19 syntax.relation attachment=ambiguous marker="with" from=$participant.frame.1.native.x13 to=$participant.frame.1.native.x20
@participant.frame.1.native.x20 syntax.nominal dependent="linear" head="complexity"
@participant.frame.1.native.x3 syntax.relation from=$participant.frame.1.native.x2 to=$participant.frame.1.native.x4
@participant.it sem.participant_reference_form head=it surface=it surface=It
@participant.complement sem.participant_slot_policy slot=complement excluded_verb=am excluded_verb=is excluded_verb=are excluded_verb=was excluded_verb=were excluded_verb=be excluded_verb=been excluded_verb=being excluded_verb=seem excluded_verb=seems excluded_verb=seemed excluded_verb=become excluded_verb=becomes excluded_verb=became
@participant.history.context sem.participant_context_policy source=history form=declarative form=interrogative form=imperative
@participant.local.conditional_proform sem.participant_context_policy source=local form=interrogative link=conditional_proform marker=if proform=so
@participant.recency sem.participant_preference_policy source=history basis=frame_position
@participant.linked_local_scope sem.participant_preference_policy source=local basis=evidence_linked_local_context
@gr.8ee8e8ac77610c56c0158cd5 sem.participant_site goal=$gr.f97818d29384bfd11b4c7ff5 current=$official.current clause=$x7 nominal=$x8 slot=complement slot_policy=$participant.complement reference_form=$participant.it
@gr.f3025d28665dc1074e9aac04 sem.participant_option site=$gr.8ee8e8ac77610c56c0158cd5 source=history frame=$participant.frame.1 clause=$participant.frame.1.native.x1 nominal=$participant.frame.1.native.x2 slot=complement slot_policy=$participant.complement context_policy=$participant.history.context
@gr.8cb94b3ebd67f650834fb98e sem.participant_option site=$gr.8ee8e8ac77610c56c0158cd5 source=local current=$official.current clause=$x0 nominal=$x2 slot=complement slot_policy=$participant.complement context_policy=$participant.local.conditional_proform context_relation=$x5
@gr.8897540d0d5af21c7cd9b34b sem.participant_option site=$gr.8ee8e8ac77610c56c0158cd5 source=history frame=$participant.frame.1 clause=$participant.frame.1.native.x10 nominal=$participant.frame.1.native.x11 slot=complement slot_policy=$participant.complement context_policy=$participant.history.context
@gr.2bc28b8c877f9f298c51a2fd sem.participant_preference option=$gr.f3025d28665dc1074e9aac04 tier=most_recent_history policy=$participant.recency position=1 latest_frame=$participant.frame.1
@gr.9caa48b404e23386bde6e83b sem.participant_preference option=$gr.8cb94b3ebd67f650834fb98e tier=linked_local_context policy=$participant.linked_local_scope
@gr.5ee034a98b989099fdb43b2a sem.participant_preference option=$gr.8897540d0d5af21c7cd9b34b tier=most_recent_history policy=$participant.recency position=1 latest_frame=$participant.frame.1
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
