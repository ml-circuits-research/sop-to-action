# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0020-01.md","promptDigest":"c21f18c9581ea0e4a9120fc54387c3cc40bb2515c322ec22007dcc978ab0c1c9","sourceDigest":"90cd4cd64be1d65cca154ded8d9b04fd806f2125935fd317d15fc8ac6c7e0fe2"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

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
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
