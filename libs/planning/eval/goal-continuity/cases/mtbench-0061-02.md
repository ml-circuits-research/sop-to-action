# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0061-02.md","promptDigest":"4d1c8bb32a0bbe906b583fc8671126a43d20e06c596e6b18bf96a2a5de6e4fd9","sourceDigest":"72bcd98592f45d9c8f51335e844eac4bef8b4ed200b15507162e33d0e9eecfd0"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.nominal dependent="What" head="assumptions"
@x1 syntax.clause form=interrogative auxiliary="have" verb="made" complement=$x0 subject=$x2
@x2 syntax.nominal head="you"
@x3 syntax.relation marker="in" from=$x1 to=$x4
@x4 syntax.nominal dependent="your" head="response"
@x5 syntax.clause form=interrogative verb="Are" modifier="valid" subject=$x6
@x6 syntax.nominal head="they"
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.2572cee4102a95d1da5c8432 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x1 form=interrogative observed_verb="made" illocution=unknown
@gr.da7e736fcf5090a5e8182467 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x5 form=interrogative observed_verb="Are" illocution=unknown
@gr.071d6de92b39346a0bb5f80e sem.request_goal candidate=$gr.2572cee4102a95d1da5c8432 turn=$syntax.turn.1 clause=$x1
@gr.24dba887e08fc7183bf63141 sem.request_goal candidate=$gr.da7e736fcf5090a5e8182467 turn=$syntax.turn.1 clause=$x5
@gr.002fc6ade8f1c0d555e1bf5f sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.071d6de92b39346a0bb5f80e goal=$gr.24dba887e08fc7183bf63141
@gr.79d4c1f116aea5c8b175cbfb sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 clause=$x1 clause=$x5 goal=$gr.071d6de92b39346a0bb5f80e goal=$gr.24dba887e08fc7183bf63141 goal_group=$gr.002fc6ade8f1c0d555e1bf5f
@conversation.user_voice source.conversation_voice speaker=user addressee=assistant
@conversation.you source.conversation_pronoun surface="you" surface="You" slot=head form=personal person=second number=undetermined
@conversation.your source.conversation_pronoun surface="your" surface="Your" slot=dependent form=possessive_determiner person=second number=undetermined
@gr.4366e514ec9128a2cebf0b3c sem.conversation_role turn=$syntax.turn.1 current=$official.current clause=$x1 owner=$x3 nominal=$x4 port=relation_object entry=$conversation.your voice=$conversation.user_voice surface="your" slot=dependent form=possessive_determiner person=second number=undetermined perspective=addressee status=possible_addressee candidate_participant=assistant
@gr.4a0ba6a22ba238487162ae20 sem.conversation_role turn=$syntax.turn.1 current=$official.current clause=$x1 owner=$x1 nominal=$x2 port=subject entry=$conversation.you voice=$conversation.user_voice surface="you" slot=head form=personal person=second number=undetermined perspective=addressee status=possible_addressee candidate_participant=assistant
@gr.a16cfc77af44804c05a78764 sem.conversation_possessive turn=$syntax.turn.1 current=$official.current possessor=$gr.4366e514ec9128a2cebf0b3c possessed=$x4
@information.what lex.information_form lead="what" site=head site=dependent kind=value
@gr.bdd8875071a7dbbdfe5694db sem.information_demand goal=$gr.071d6de92b39346a0bb5f80e clause=$x1 scope=matrix port=complement site=dependent owner=$x0 lexeme=$information.what kind=value status=candidate
@participant.they sem.participant_reference_form head=they surface=they surface=They
@participant.subject sem.participant_slot_policy slot=subject
@gr.e3289636d11e09299c002995 sem.participant_site goal=$gr.24dba887e08fc7183bf63141 current=$official.current clause=$x5 nominal=$x6 slot=subject slot_policy=$participant.subject reference_form=$participant.they
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
