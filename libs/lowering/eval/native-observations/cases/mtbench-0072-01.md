# A5 native observation lowering

A4 input identity: {"kind":"official","a4Fixture":"mtbench-0072-01.md","a4FixtureDigest":"0af127e64fe8cf7e46e7bccede65e5669f08320d99546e84ebf7788c26eb8177","a4CircuitDigest":"d0d275f7a943a0ab80d608dd1fbf9fe2bd59fbd3993524b958c19bdb99010cdf","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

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
@gr.54c8e8e746e7ca21660a6738 plan.goal_obligation goal=$gr.f2aa2591462300770dd8b306 turn=$syntax.turn.1 candidate=$gr.89ab813d99d4817e747feba9 clause=$x0 disposition=open refinement=information_question information_demand=$gr.3f014427982f3911bf558f3f conversation_role=$gr.4e04a1c37001a942b141e87c
@gr.31a20bb6920d677285af33f8 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.47b4e65d8a1ce6ddceefb694 status=goal_hypotheses obligation=$gr.54c8e8e746e7ca21660a6738
@gr.7bbe327897904ff79258ace0 plan.refinement_blocker obligation=$gr.54c8e8e746e7ca21660a6738 reason=method_missing
@gr.c275b0acc63b8bf9b64318fb plan.goal_refinement obligation=$gr.54c8e8e746e7ca21660a6738 turn=$syntax.turn.1 status=pending reason=method_missing blocker=$gr.7bbe327897904ff79258ace0
@gr.35f8c0dd0fc484fe7cfe4864 plan.refinement_receipt preservation=$gr.31a20bb6920d677285af33f8 turn=$syntax.turn.1 status=pending refinement=$gr.c275b0acc63b8bf9b64318fb
```

## Result

Preserve the original refinement and pending dispositions. Lower supported observed relation reads to pure local candidate-evidence invocations with exact native witnesses and a scoped destination. The projection creates no executed operation, result value, answer, or authorization.
