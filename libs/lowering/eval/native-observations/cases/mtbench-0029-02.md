# A5 native observation lowering

A4 input identity: {"kind":"official","a4Fixture":"mtbench-0029-02.md","a4FixtureDigest":"ffe0270959abfa98480788ecd8c513736bd88730bee0273bf8e47690d7861e3e","a4CircuitDigest":"9882b6c22d99762933e6cffc562d6923c9de448dc7ced446f64598b23b184e17","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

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
@gr.9b7bd1a6d7c106ec5033b132 plan.goal_obligation goal=$gr.19d508872e32385f55b1cf93 turn=$syntax.turn.1 candidate=$gr.71f7e552c2d6404d67fee13f clause=$x4 disposition=open refinement=information_question information_demand=$gr.18cbcf1d2396b8cf23eac451 conversation_role=$gr.76b0919c162cb58879e3cfd1
@gr.b2fd909a41f1d364fbc29b04 plan.goal_obligation goal=$gr.94587042cbf8d146fcec902d turn=$syntax.turn.1 candidate=$gr.2eaf153cf90218ba5936df62 clause=$x2 disposition=open refinement=information_question information_demand=$gr.d38b2f32b839dcd3281ec6f0
@gr.57671592348921fef68f1db6 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.141196d33194c45cce15105c status=goal_hypotheses goal_group=$gr.6ecb4772737be0b6adea17d5 obligation=$gr.9b7bd1a6d7c106ec5033b132 obligation=$gr.b2fd909a41f1d364fbc29b04
@gr.a25cb7519618822b9d70f3fb plan.refinement_blocker obligation=$gr.9b7bd1a6d7c106ec5033b132 reason=method_missing
@gr.16abbe65bb080c048b2e3716 plan.refinement_blocker obligation=$gr.b2fd909a41f1d364fbc29b04 reason=method_missing
@gr.9caaf4793063f4a4f9f59720 plan.goal_refinement obligation=$gr.9b7bd1a6d7c106ec5033b132 turn=$syntax.turn.1 status=pending reason=method_missing blocker=$gr.a25cb7519618822b9d70f3fb
@gr.245423bb947a9f1f73af868f plan.goal_refinement obligation=$gr.b2fd909a41f1d364fbc29b04 turn=$syntax.turn.1 status=pending reason=method_missing blocker=$gr.16abbe65bb080c048b2e3716
@gr.45f35f9a0c7b6d6ef62ab84e plan.refinement_receipt preservation=$gr.57671592348921fef68f1db6 turn=$syntax.turn.1 status=pending refinement=$gr.245423bb947a9f1f73af868f refinement=$gr.9caaf4793063f4a4f9f59720
```

## Result

Preserve the original refinement and pending dispositions. Lower supported observed relation reads to pure local candidate-evidence invocations with exact native witnesses and a scoped destination. The projection creates no executed operation, result value, answer, or authorization.
