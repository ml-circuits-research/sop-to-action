# A6 native observations

A5 input identity: {"kind":"official","a5Fixture":"mtbench-0020-01.md","a5FixtureDigest":"8483ae1fd0e1f2eb99f0e64d5e746df1f6f9ca280fce27c6feb5d63cab71acaa","a5CircuitDigest":"91a029fd9beaa8e56b1099c79c99e7333fc58ddc444d3dac7c432599b313f92a","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.nominal head="Picture"
@x2 syntax.nominal head="yourself"
@x3 syntax.relation marker="as" from=$x1 to=$x4
@x4 syntax.nominal dependent="a" dependent="100" dependent="years" dependent="old" head="tree"
@x5 syntax.relation marker="in" from=$x4 to=$x6
@x6 syntax.nominal dependent="a" dependent="lush" head="forest"
@x1 syntax.clause form=imperative verb="minding" modifier="when" modifier="suddenly" modifier="up" complement=$x0 complement=$x2 complement=$x7 complement=$x8
@x7 syntax.nominal dependent="your" dependent="own" head="business"
@x8 syntax.nominal dependent="a" head="bunch"
@x9 syntax.relation marker="of" from=$x8 to=$x10
@x10 syntax.nominal dependent="deforesters" head="shows"
@x11 syntax.relation marker="to" from=$x1 to=$x12
@x12 syntax.clause form=nonfinite verb="chop" modifier="down" complement=$x13
@x13 syntax.nominal head="you"
@x14 syntax.clause form=interrogative modifier="How" auxiliary="do" verb="feel" subject=$x15
@x15 syntax.nominal head="you"
@x17 syntax.clause form=declarative modifier="when" verb="start" subject=$x18
@x18 syntax.nominal dependent="those" head="guys"
@x20 syntax.clause form=nonfinite verb="hacking" modifier="away"
@x21 syntax.relation marker="at" from=$x20 to=$x22
@x22 syntax.nominal head="you"
@x16 syntax.relation from=$x14 to=$x17
@x19 syntax.relation from=$x17 to=$x20
@official.current dialogue.current position=1 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.0d20f9b4e61533ae2b812ef5 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x1 form=imperative observed_verb="minding" illocution=unknown unresolved_clause=$x12 dependent_relation=$x11
@gr.5e3c70513eaa4d276f658e50 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x14 form=interrogative observed_verb="feel" illocution=unknown unresolved_clause=$x17 unresolved_clause=$x20 dependent_relation=$x16 dependent_relation=$x19
@gr.2a33acd8585505d59a0c0fe7 sem.request_goal candidate=$gr.5e3c70513eaa4d276f658e50 turn=$syntax.turn.1 clause=$x14
@gr.a7aa963f31243f78bffb0a15 sem.request_goal candidate=$gr.0d20f9b4e61533ae2b812ef5 turn=$syntax.turn.1 clause=$x1
@gr.fdc431e83a0b4bc6644c161e sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.2a33acd8585505d59a0c0fe7 goal=$gr.a7aa963f31243f78bffb0a15
@gr.1eeffcca5f38f35febecd70e sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x10 syntax=$x11 syntax=$x12 syntax=$x13 syntax=$x14 syntax=$x15 syntax=$x16 syntax=$x17 syntax=$x18 syntax=$x19 syntax=$x2 syntax=$x20 syntax=$x21 syntax=$x22 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 syntax=$x9 clause=$x1 clause=$x12 clause=$x14 clause=$x17 clause=$x20 goal=$gr.2a33acd8585505d59a0c0fe7 goal=$gr.a7aa963f31243f78bffb0a15 goal_group=$gr.fdc431e83a0b4bc6644c161e
@conversation.user_voice source.conversation_voice speaker=user addressee=assistant
@conversation.you source.conversation_pronoun surface="you" surface="You" slot=head form=personal person=second number=undetermined
@conversation.your source.conversation_pronoun surface="your" surface="Your" slot=dependent form=possessive_determiner person=second number=undetermined
@gr.02e6c51608cbd9ed7ffddf0f sem.conversation_role turn=$syntax.turn.1 current=$official.current clause=$x14 owner=$x14 nominal=$x15 port=subject entry=$conversation.you voice=$conversation.user_voice surface="you" slot=head form=personal person=second number=undetermined perspective=addressee status=possible_addressee candidate_participant=assistant
@gr.261d1f9a218ff6cca97b530e sem.conversation_role turn=$syntax.turn.1 current=$official.current clause=$x1 owner=$x1 nominal=$x7 port=complement entry=$conversation.your voice=$conversation.user_voice surface="your" slot=dependent form=possessive_determiner person=second number=undetermined perspective=addressee status=possible_addressee candidate_participant=assistant
@gr.22705f2e2f06019c3d531c11 sem.conversation_possessive turn=$syntax.turn.1 current=$official.current possessor=$gr.261d1f9a218ff6cca97b530e possessed=$x7
@information.how lex.information_form lead="how" site=head site=modifier kind=manner
@gr.eb24b070e1ae9cf7b5fa6be4 sem.information_demand goal=$gr.2a33acd8585505d59a0c0fe7 clause=$x14 scope=matrix port=modifier site=modifier owner=$x14 lexeme=$information.how kind=manner status=candidate
@gr.b6b84d396e0a56e3df31b105 plan.goal_gap goal=$gr.2a33acd8585505d59a0c0fe7 reason=dependent_scope_open
@gr.d008c1b57d7a386515fe3f54 plan.goal_gap goal=$gr.a7aa963f31243f78bffb0a15 reason=dependent_scope_open
@gr.9f44d8ecdaaec8e9a8dbf4aa plan.goal_obligation goal=$gr.2a33acd8585505d59a0c0fe7 turn=$syntax.turn.1 candidate=$gr.5e3c70513eaa4d276f658e50 clause=$x14 disposition=open refinement=information_question gap=$gr.b6b84d396e0a56e3df31b105 dependent_relation=$x16 dependent_relation=$x19 information_demand=$gr.eb24b070e1ae9cf7b5fa6be4 conversation_role=$gr.02e6c51608cbd9ed7ffddf0f
@gr.e125bcec668394618259fa73 plan.goal_obligation goal=$gr.a7aa963f31243f78bffb0a15 turn=$syntax.turn.1 candidate=$gr.0d20f9b4e61533ae2b812ef5 clause=$x1 disposition=open refinement=requested_action gap=$gr.d008c1b57d7a386515fe3f54 dependent_relation=$x11 conversation_role=$gr.261d1f9a218ff6cca97b530e
@gr.dfadcae1192d70f1c8c14099 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.1eeffcca5f38f35febecd70e status=goal_hypotheses goal_group=$gr.fdc431e83a0b4bc6644c161e obligation=$gr.9f44d8ecdaaec8e9a8dbf4aa obligation=$gr.e125bcec668394618259fa73
@gr.9e24ba410348916c418f8056 plan.refinement_blocker obligation=$gr.9f44d8ecdaaec8e9a8dbf4aa reason=dependent_scope_open witness=$x16
@gr.a2b9e8c402d38e02e2a54e90 plan.refinement_blocker obligation=$gr.9f44d8ecdaaec8e9a8dbf4aa reason=dependent_scope_open witness=$x19
@gr.c32cae1719570cdff7b2bd2e plan.refinement_blocker obligation=$gr.e125bcec668394618259fa73 reason=dependent_scope_open witness=$x11
@gr.af9f79ba0b8f2354843e4f37 plan.refinement_blocker obligation=$gr.9f44d8ecdaaec8e9a8dbf4aa reason=method_missing
@gr.1e6e3769550ed8d1dd814a7b plan.refinement_blocker obligation=$gr.e125bcec668394618259fa73 reason=method_missing
@gr.d043d7efeb8c938ffae40c24 plan.goal_refinement obligation=$gr.9f44d8ecdaaec8e9a8dbf4aa turn=$syntax.turn.1 status=pending reason=dependent_scope_open blocker=$gr.9e24ba410348916c418f8056 blocker=$gr.a2b9e8c402d38e02e2a54e90 blocker=$gr.af9f79ba0b8f2354843e4f37
@gr.df6b9c7d33096a386aab5c66 plan.goal_refinement obligation=$gr.e125bcec668394618259fa73 turn=$syntax.turn.1 status=pending reason=dependent_scope_open blocker=$gr.1e6e3769550ed8d1dd814a7b blocker=$gr.c32cae1719570cdff7b2bd2e
@gr.0d15c088dba00f835bbe34a6 plan.refinement_receipt preservation=$gr.dfadcae1192d70f1c8c14099 turn=$syntax.turn.1 status=pending refinement=$gr.d043d7efeb8c938ffae40c24 refinement=$gr.df6b9c7d33096a386aab5c66
@gr.f513890311ee370d16a6b00c lower.refinement_disposition refinement=$gr.d043d7efeb8c938ffae40c24 obligation=$gr.9f44d8ecdaaec8e9a8dbf4aa turn=$syntax.turn.1 status=pending reason=dependent_scope_open
@gr.eb3b07d74035b53993345a16 lower.refinement_disposition refinement=$gr.df6b9c7d33096a386aab5c66 obligation=$gr.e125bcec668394618259fa73 turn=$syntax.turn.1 status=pending reason=dependent_scope_open
@gr.6deef2e0fb8ec79ace2a5e34 lower.lowering_receipt refinement=$gr.0d15c088dba00f835bbe34a6 turn=$syntax.turn.1 status=pending disposition=$gr.eb3b07d74035b53993345a16 disposition=$gr.f513890311ee370d16a6b00c
```

## Result

Project the exact originally captured edge values to each local invocation’s candidate-evidence destination. Preserve pending and missing inputs. Report no final answer, external action, or new fact.
