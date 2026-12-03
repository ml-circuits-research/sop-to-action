# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0072-01.md","promptDigest":"a7dc98ca396793ab56f1d38893e1457350dbcb894367c4c0929111ecd234271b","sourceDigest":"0cb00c14709f2831fe59b40bb43d399b99818fde4e45525d821b85c88b500304"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.clause form=interrogative modifier="How" auxiliary="do" verb="shape" subject=$x1 complement=$x4
@x1 syntax.nominal dependent="the" head="stages"
@x2 syntax.relation marker="of" from=$x1 to=$x3
@x3 syntax.nominal head="life"
@x4 syntax.nominal dependent="our" head="understanding"
@x5 syntax.relation marker="of" from=$x4 to=$x7
@x6 syntax.nominal head="time"
@x7 syntax.coordination conjunction="and" conjunct=$x6 conjunct=$x8
@x8 syntax.nominal head="mortality"
@official.current dialogue.current position=1 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.89ab813d99d4817e747feba9 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x0 form=interrogative observed_verb="shape" illocution=unknown
@gr.f2aa2591462300770dd8b306 sem.request_goal candidate=$gr.89ab813d99d4817e747feba9 turn=$syntax.turn.1 clause=$x0
@gr.47b4e65d8a1ce6ddceefb694 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 clause=$x0 goal=$gr.f2aa2591462300770dd8b306
@conversation.our source.conversation_pronoun surface="our" surface="Our" slot=dependent form=possessive_determiner person=first number=plural
@conversation.user_voice source.conversation_voice speaker=user addressee=assistant
@gr.4e04a1c37001a942b141e87c sem.conversation_role turn=$syntax.turn.1 current=$official.current clause=$x0 owner=$x0 nominal=$x4 port=complement entry=$conversation.our voice=$conversation.user_voice surface="our" slot=dependent form=possessive_determiner person=first number=plural perspective=speaker status=open_group included_participant=user
@gr.ac75cc2a50af2b5d5d79072c sem.conversation_possessive turn=$syntax.turn.1 current=$official.current possessor=$gr.4e04a1c37001a942b141e87c possessed=$x4
@information.how lex.information_form lead="how" site=head site=modifier kind=manner
@gr.3f014427982f3911bf558f3f sem.information_demand goal=$gr.f2aa2591462300770dd8b306 clause=$x0 scope=matrix port=modifier site=modifier owner=$x0 lexeme=$information.how kind=manner status=candidate
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
