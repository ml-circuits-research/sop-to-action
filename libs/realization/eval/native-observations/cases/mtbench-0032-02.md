# A7 native observation realization

A6 input identity: {"kind":"official","a6Fixture":"mtbench-0032-02.md","a6FixtureDigest":"7f18d1e055d5cd4d8d7ced88f1cd967a1f0f40028aba2e9e18399ad5296d16d4","a6CircuitDigest":"50e9ec2abd21f5b54cb0e20fe3231bb555959ee1ee174e4b020de6bbfc0be634","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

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
@gr.6c3d081ca0b635001c979e09 plan.goal_gap goal=$gr.322bf3e92efc41a7954f1611 reason=dependent_scope_open
@gr.416224770d9aa3157bfb4d1b plan.goal_gap goal=$gr.322bf3e92efc41a7954f1611 reason=participant_reference_open
@gr.6323dfaf2ee44bde237a723a plan.goal_obligation goal=$gr.322bf3e92efc41a7954f1611 turn=$syntax.turn.1 candidate=$gr.c6eb38f3016ead18dc9cea67 clause=$x15 disposition=open refinement=information_question gap=$gr.416224770d9aa3157bfb4d1b gap=$gr.6c3d081ca0b635001c979e09 dependent_relation=$x0 dependent_relation=$x6 information_demand=$gr.3addbd0d64bc79f32d08f434 participant_site=$gr.57a46bc2d451139fb606a90a participant_option=$gr.72757d0a49a51759985b03ca participant_option=$gr.ec94446038ffa08d9acf2497 participant_option=$gr.fc82a335886406c63f68624d participant_preference=$gr.0e05afb1cb3502b2ded05251 participant_preference=$gr.10e183d36ffb0ba70836e5ce participant_preference=$gr.4d62503042d4f034115df6ae
@gr.fe4c888f9a4b01edfad8f513 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.f8803de45b5b1ed5ab6d0e1e status=goal_hypotheses obligation=$gr.6323dfaf2ee44bde237a723a
@gr.5cdd41b4a7f70e93cdff3000 plan.refinement_blocker obligation=$gr.6323dfaf2ee44bde237a723a reason=dependent_scope_open witness=$x0
@gr.d3b8fe6b072fe78f6ac1d7cd plan.refinement_blocker obligation=$gr.6323dfaf2ee44bde237a723a reason=dependent_scope_open witness=$x6
@gr.a32e1d90cbf4669e062e018a plan.refinement_blocker obligation=$gr.6323dfaf2ee44bde237a723a reason=method_missing
@gr.e1e756010db6fc0f2acf0dcb plan.goal_refinement obligation=$gr.6323dfaf2ee44bde237a723a turn=$syntax.turn.1 status=pending reason=dependent_scope_open blocker=$gr.5cdd41b4a7f70e93cdff3000 blocker=$gr.a32e1d90cbf4669e062e018a blocker=$gr.d3b8fe6b072fe78f6ac1d7cd
@gr.2e9048e345668370383d4a8b plan.refinement_receipt preservation=$gr.fe4c888f9a4b01edfad8f513 turn=$syntax.turn.1 status=pending refinement=$gr.e1e756010db6fc0f2acf0dcb
@gr.fe2fbf6547803f5a067a91e9 lower.refinement_disposition refinement=$gr.e1e756010db6fc0f2acf0dcb obligation=$gr.6323dfaf2ee44bde237a723a turn=$syntax.turn.1 status=pending reason=dependent_scope_open
@gr.890a0794f2c6da734faa58ae lower.lowering_receipt refinement=$gr.2e9048e345668370383d4a8b turn=$syntax.turn.1 status=pending disposition=$gr.fe2fbf6547803f5a067a91e9
@gr.d433bfffa044df44dd483ffe exec.observation_execution_disposition lowering=$gr.fe2fbf6547803f5a067a91e9 obligation=$gr.6323dfaf2ee44bde237a723a turn=$syntax.turn.1 status=pending reason=dependent_scope_open
@gr.76b25a29bdc16473b412e2a4 exec.observation_execution_receipt lowering=$gr.890a0794f2c6da734faa58ae turn=$syntax.turn.1 status=pending disposition=$gr.d433bfffa044df44dd483ffe
```

## Result

Render concise English justified by the scoped observations. Retain multiple values and outstanding goals. Use trusted display labels where available. Report no unsupported claim or completed action.
