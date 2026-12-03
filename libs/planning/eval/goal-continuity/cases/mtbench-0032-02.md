# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0032-02.md","promptDigest":"e60d4362aa1bbad736c45fdbeb5d4cac4fd14bda0432e83cbc78d6d6df3c0335","sourceDigest":"28320b43f3cfb5816bc7866c35b75a42622743e57787d70f6361515e1de8261f"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.relation marker="If" from=$x15 to=$x2
@x1 syntax.nominal dependent="the" head="startup"
@x2 syntax.clause form=declarative verb="maintains" subject=$x1 complement=$x3
@x3 syntax.nominal dependent="the" dependent="same" head="strategy"
@x4 syntax.relation attachment=ambiguous marker="for" from=$x2 to=$x5
@x5 syntax.nominal dependent="the" dependent="third" head="year"
@x7 syntax.clause form=nonfinite verb="investing" complement=$x8
@x8 syntax.nominal head="half"
@x9 syntax.relation marker="of" from=$x8 to=$x12
@x10 syntax.nominal dependent="the" dependent="previous" head="year"
@x11 syntax.relation marker="'s" from=$x12 to=$x10
@x12 syntax.nominal head="amount"
@x13 syntax.relation marker="into" from=$x7 to=$x14
@x14 syntax.nominal dependent="software" head="development"
@x15 syntax.clause form=interrogative modifier="how" modifier="much" auxiliary="will" verb="invest" subject=$x16
@x16 syntax.nominal head="they"
@x17 syntax.relation marker="in" from=$x15 to=$x18
@x18 syntax.nominal dependent="the" dependent="third" head="year"
@x6 syntax.relation from=$x2 to=$x7
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.c6eb38f3016ead18dc9cea67 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x15 form=interrogative observed_verb="invest" illocution=unknown unresolved_clause=$x2 unresolved_clause=$x7 dependent_relation=$x0 dependent_relation=$x6
@gr.322bf3e92efc41a7954f1611 sem.request_goal candidate=$gr.c6eb38f3016ead18dc9cea67 turn=$syntax.turn.1 clause=$x15
@gr.f8803de45b5b1ed5ab6d0e1e sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x10 syntax=$x11 syntax=$x12 syntax=$x13 syntax=$x14 syntax=$x15 syntax=$x16 syntax=$x17 syntax=$x18 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 syntax=$x9 clause=$x15 clause=$x2 clause=$x7 goal=$gr.322bf3e92efc41a7954f1611
@information.how_much lex.information_form lead="how" tail="much" site=dependent site=modifier kind=quantity
@gr.3addbd0d64bc79f32d08f434 sem.information_demand goal=$gr.322bf3e92efc41a7954f1611 clause=$x15 scope=matrix port=modifier site=modifier owner=$x15 lexeme=$information.how_much kind=quantity status=candidate
@participant.frame.1 sem.participant_frame key="mtbench/112/m1" position=1 speaker=user syntax=$participant.frame.1.native.x0 syntax=$participant.frame.1.native.x2 syntax=$participant.frame.1.native.x3 syntax=$participant.frame.1.native.x4 syntax=$participant.frame.1.native.x5 syntax=$participant.frame.1.native.x6 syntax=$participant.frame.1.native.x8 syntax=$participant.frame.1.native.x9 syntax=$participant.frame.1.native.x10 syntax=$participant.frame.1.native.x11 syntax=$participant.frame.1.native.x12 syntax=$participant.frame.1.native.x13 syntax=$participant.frame.1.native.x14 syntax=$participant.frame.1.native.x15 syntax=$participant.frame.1.native.x16 syntax=$participant.frame.1.native.x17 syntax=$participant.frame.1.native.x18 syntax=$participant.frame.1.native.x19 syntax=$participant.frame.1.native.x20 syntax=$participant.frame.1.native.x22 syntax=$participant.frame.1.native.x23 syntax=$participant.frame.1.native.x24 syntax=$participant.frame.1.native.x25 syntax=$participant.frame.1.native.x26 syntax=$participant.frame.1.native.x1 syntax=$participant.frame.1.native.x7 syntax=$participant.frame.1.native.x21
@participant.frame.1.native.x0 syntax.nominal dependent="A" dependent="tech" dependent="startup" head="invests"
@participant.frame.1.native.x2 syntax.nominal dependent="$" head="8000"
@participant.frame.1.native.x3 syntax.relation marker="in" from=$participant.frame.1.native.x2 to=$participant.frame.1.native.x4
@participant.frame.1.native.x4 syntax.nominal dependent="software" head="development"
@participant.frame.1.native.x5 syntax.relation marker="in" from=$participant.frame.1.native.x7 to=$participant.frame.1.native.x6
@participant.frame.1.native.x6 syntax.nominal dependent="the" dependent="first" head="year"
@participant.frame.1.native.x8 syntax.coordination conjunction="and" conjunct=$participant.frame.1.native.x7 conjunct=$participant.frame.1.native.x9
@participant.frame.1.native.x9 syntax.clause form=declarative modifier="then" verb="invests" complement=$participant.frame.1.native.x10
@participant.frame.1.native.x10 syntax.nominal head="half"
@participant.frame.1.native.x11 syntax.relation marker="of" from=$participant.frame.1.native.x10 to=$participant.frame.1.native.x12
@participant.frame.1.native.x12 syntax.nominal dependent="that" head="amount"
@participant.frame.1.native.x13 syntax.relation marker="in" from=$participant.frame.1.native.x9 to=$participant.frame.1.native.x14
@participant.frame.1.native.x14 syntax.nominal dependent="software" head="development"
@participant.frame.1.native.x15 syntax.relation marker="in" from=$participant.frame.1.native.x9 to=$participant.frame.1.native.x16
@participant.frame.1.native.x16 syntax.nominal dependent="the" dependent="second" head="year"
@participant.frame.1.native.x17 syntax.nominal head="What"
@participant.frame.1.native.x18 syntax.clause form=interrogative verb="'s" complement=$participant.frame.1.native.x17 subject=$participant.frame.1.native.x19
@participant.frame.1.native.x19 syntax.nominal dependent="the" dependent="total" head="amount"
@participant.frame.1.native.x20 syntax.nominal dependent="the" head="startup"
@participant.frame.1.native.x22 syntax.clause form=nonfinite verb="invested" subject=$participant.frame.1.native.x20
@participant.frame.1.native.x23 syntax.relation marker="in" from=$participant.frame.1.native.x22 to=$participant.frame.1.native.x24
@participant.frame.1.native.x24 syntax.nominal dependent="software" head="development"
@participant.frame.1.native.x25 syntax.relation marker="over" from=$participant.frame.1.native.x22 to=$participant.frame.1.native.x26
@participant.frame.1.native.x26 syntax.nominal dependent="the" dependent="two" head="years"
@participant.frame.1.native.x1 syntax.relation from=$participant.frame.1.native.x0 to=$participant.frame.1.native.x2
@participant.frame.1.native.x7 syntax.clause form=fragment complement=$participant.frame.1.native.x0
@participant.frame.1.native.x21 syntax.relation from=$participant.frame.1.native.x19 to=$participant.frame.1.native.x22
@participant.they sem.participant_reference_form head=they surface=they surface=They
@participant.subject sem.participant_slot_policy slot=subject
@participant.complement sem.participant_slot_policy slot=complement excluded_verb=am excluded_verb=is excluded_verb=are excluded_verb=was excluded_verb=were excluded_verb=be excluded_verb=been excluded_verb=being excluded_verb=seem excluded_verb=seems excluded_verb=seemed excluded_verb=become excluded_verb=becomes excluded_verb=became
@participant.history.context sem.participant_context_policy source=history form=declarative form=interrogative form=imperative
@participant.local.dependency sem.participant_context_policy source=local form=declarative link=native_dependency marker=if marker=when marker=after marker=before marker=while
@participant.recency sem.participant_preference_policy source=history basis=frame_position
@participant.linked_local_scope sem.participant_preference_policy source=local basis=evidence_linked_local_context
@gr.57a46bc2d451139fb606a90a sem.participant_site goal=$gr.322bf3e92efc41a7954f1611 current=$official.current clause=$x15 nominal=$x16 slot=subject slot_policy=$participant.subject reference_form=$participant.they
@gr.ec94446038ffa08d9acf2497 sem.participant_option site=$gr.57a46bc2d451139fb606a90a source=history frame=$participant.frame.1 clause=$participant.frame.1.native.x18 nominal=$participant.frame.1.native.x19 slot=subject slot_policy=$participant.subject context_policy=$participant.history.context
@gr.72757d0a49a51759985b03ca sem.participant_option site=$gr.57a46bc2d451139fb606a90a source=local current=$official.current clause=$x2 nominal=$x1 slot=subject slot_policy=$participant.subject context_policy=$participant.local.dependency context_relation=$x0
@gr.fc82a335886406c63f68624d sem.participant_option site=$gr.57a46bc2d451139fb606a90a source=local current=$official.current clause=$x2 nominal=$x3 slot=complement slot_policy=$participant.complement context_policy=$participant.local.dependency context_relation=$x0
@gr.0e05afb1cb3502b2ded05251 sem.participant_preference option=$gr.ec94446038ffa08d9acf2497 tier=most_recent_history policy=$participant.recency position=1 latest_frame=$participant.frame.1
@gr.10e183d36ffb0ba70836e5ce sem.participant_preference option=$gr.72757d0a49a51759985b03ca tier=linked_local_context policy=$participant.linked_local_scope
@gr.4d62503042d4f034115df6ae sem.participant_preference option=$gr.fc82a335886406c63f68624d tier=linked_local_context policy=$participant.linked_local_scope
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
