# A5 native observation lowering

A4 input identity: {"kind":"official","a4Fixture":"mtbench-0061-02.md","a4FixtureDigest":"667f03be3ab0f24791fd96d8aa4af58e61de99c3bdf2ad831b754471c9e5f365","a4CircuitDigest":"37e5e6f4fd71a13760f9c3c0082fe127d22918b7334f96c13631b7c181fe7943","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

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
@gr.14755aed1d97e539dc291019 plan.goal_gap goal=$gr.24dba887e08fc7183bf63141 reason=participant_reference_open
@gr.7d005f94e0b2c6aa762415ed plan.goal_obligation goal=$gr.071d6de92b39346a0bb5f80e turn=$syntax.turn.1 candidate=$gr.2572cee4102a95d1da5c8432 clause=$x1 disposition=open refinement=information_question information_demand=$gr.bdd8875071a7dbbdfe5694db conversation_role=$gr.4366e514ec9128a2cebf0b3c conversation_role=$gr.4a0ba6a22ba238487162ae20
@gr.dd9abc6163882c637c1392a1 plan.goal_obligation goal=$gr.24dba887e08fc7183bf63141 turn=$syntax.turn.1 candidate=$gr.da7e736fcf5090a5e8182467 clause=$x5 disposition=open refinement=information_question gap=$gr.14755aed1d97e539dc291019 participant_site=$gr.e3289636d11e09299c002995
@gr.da9ba3592b9f8fe472d2deb1 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.79d4c1f116aea5c8b175cbfb status=goal_hypotheses goal_group=$gr.002fc6ade8f1c0d555e1bf5f obligation=$gr.7d005f94e0b2c6aa762415ed obligation=$gr.dd9abc6163882c637c1392a1
@gr.75ac6cc977223da9ef27b2f6 plan.refinement_blocker obligation=$gr.7d005f94e0b2c6aa762415ed reason=method_missing
@gr.d72049795f305049dfb98678 plan.refinement_blocker obligation=$gr.dd9abc6163882c637c1392a1 reason=method_missing
@gr.b51ca2896eee5d10901a3b54 plan.goal_refinement obligation=$gr.7d005f94e0b2c6aa762415ed turn=$syntax.turn.1 status=pending reason=method_missing blocker=$gr.75ac6cc977223da9ef27b2f6
@gr.97bbe0b344c85302bca3d794 plan.goal_refinement obligation=$gr.dd9abc6163882c637c1392a1 turn=$syntax.turn.1 status=pending reason=method_missing blocker=$gr.d72049795f305049dfb98678
@gr.47a0e2d0ca576805914b760b plan.refinement_receipt preservation=$gr.da9ba3592b9f8fe472d2deb1 turn=$syntax.turn.1 status=pending refinement=$gr.97bbe0b344c85302bca3d794 refinement=$gr.b51ca2896eee5d10901a3b54
```

## Result

Preserve the original refinement and pending dispositions. Lower supported observed relation reads to pure local candidate-evidence invocations with exact native witnesses and a scoped destination. The projection creates no executed operation, result value, answer, or authorization.
