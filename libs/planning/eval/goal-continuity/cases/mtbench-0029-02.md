# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0029-02.md","promptDigest":"9dc7989bb61a234a18d5f9507bbe5a2d487c719c7ce155484cd169b8d7dab098","sourceDigest":"b98927f13236c6aa3b9afce34297b24f8412e7bb984f161d1265985e21ccf762"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.relation marker="To" from=$x2 to=$x1
@x1 syntax.nominal dependent="which" head="direction"
@x2 syntax.clause form=interrogative auxiliary="was" verb="facing" subject=$x3
@x3 syntax.nominal head="Suresh"
@x4 syntax.clause form=interrogative modifier="How" auxiliary="do" verb="solve" subject=$x5 complement=$x6
@x5 syntax.nominal head="you"
@x6 syntax.nominal head="this"
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.2eaf153cf90218ba5936df62 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x2 form=interrogative observed_verb="facing" illocution=unknown
@gr.71f7e552c2d6404d67fee13f sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x4 form=interrogative observed_verb="solve" illocution=unknown
@gr.19d508872e32385f55b1cf93 sem.request_goal candidate=$gr.71f7e552c2d6404d67fee13f turn=$syntax.turn.1 clause=$x4
@gr.94587042cbf8d146fcec902d sem.request_goal candidate=$gr.2eaf153cf90218ba5936df62 turn=$syntax.turn.1 clause=$x2
@gr.6ecb4772737be0b6adea17d5 sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.19d508872e32385f55b1cf93 goal=$gr.94587042cbf8d146fcec902d
@gr.141196d33194c45cce15105c sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 clause=$x2 clause=$x4 goal=$gr.19d508872e32385f55b1cf93 goal=$gr.94587042cbf8d146fcec902d goal_group=$gr.6ecb4772737be0b6adea17d5
@conversation.user_voice source.conversation_voice speaker=user addressee=assistant
@conversation.you source.conversation_pronoun surface="you" surface="You" slot=head form=personal person=second number=undetermined
@gr.76b0919c162cb58879e3cfd1 sem.conversation_role turn=$syntax.turn.1 current=$official.current clause=$x4 owner=$x4 nominal=$x5 port=subject entry=$conversation.you voice=$conversation.user_voice surface="you" slot=head form=personal person=second number=undetermined perspective=addressee status=possible_addressee candidate_participant=assistant
@information.how lex.information_form lead="how" site=head site=modifier kind=manner
@information.which lex.information_form lead="which" site=head site=dependent kind=selection
@gr.18cbcf1d2396b8cf23eac451 sem.information_demand goal=$gr.19d508872e32385f55b1cf93 clause=$x4 scope=matrix port=modifier site=modifier owner=$x4 lexeme=$information.how kind=manner status=candidate
@gr.d38b2f32b839dcd3281ec6f0 sem.information_demand goal=$gr.94587042cbf8d146fcec902d clause=$x2 scope=matrix port=oblique site=dependent owner=$x1 relation=$x0 lexeme=$information.which kind=selection status=candidate
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
