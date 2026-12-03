# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0075-02.md","promptDigest":"eed0b7af80be6af5c80a71a4f815ed45f9b3aa0a1b28b8643983130474ec89a7","sourceDigest":"47935a00af5fe6b7506fb531e92e8de4ea98364f8cdc48f1ddb60e1f08c867d1"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.clause form=imperative verb="Write" complement=$x1
@x1 syntax.nominal dependent="a" dependent="concrete" head="plan"
@x2 syntax.relation marker="for" from=$x1 to=$x3
@x3 syntax.nominal dependent="your" dependent="second" head="example"
@x4 syntax.clause form=imperative verb="Include" modifier="estimates" complement=$x5
@x5 syntax.nominal head="budget"
@official.current dialogue.current position=2 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.001d8ac140d33c3c86187a78 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x4 form=imperative observed_verb="Include" illocution=unknown
@gr.83907ee3fa72e290f7c02ea5 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x0 form=imperative observed_verb="Write" illocution=unknown
@gr.bbf5e57db2745baee872bccc sem.request_goal candidate=$gr.83907ee3fa72e290f7c02ea5 turn=$syntax.turn.1 clause=$x0
@gr.d4ce69f43e26590a28c0dfb0 sem.request_goal candidate=$gr.001d8ac140d33c3c86187a78 turn=$syntax.turn.1 clause=$x4
@gr.9dec5cbdc3ff65fcca98423b sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.bbf5e57db2745baee872bccc goal=$gr.d4ce69f43e26590a28c0dfb0
@gr.dcf9baf3ca8b8c73216837e3 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 clause=$x0 clause=$x4 goal=$gr.bbf5e57db2745baee872bccc goal=$gr.d4ce69f43e26590a28c0dfb0 goal_group=$gr.9dec5cbdc3ff65fcca98423b
@conversation.user_voice source.conversation_voice speaker=user addressee=assistant
@conversation.your source.conversation_pronoun surface="your" surface="Your" slot=dependent form=possessive_determiner person=second number=undetermined
@gr.f06c21532623f49de474a7e8 sem.conversation_role turn=$syntax.turn.1 current=$official.current clause=$x0 owner=$x2 nominal=$x3 port=relation_object entry=$conversation.your voice=$conversation.user_voice surface="your" slot=dependent form=possessive_determiner person=second number=undetermined perspective=addressee status=possible_addressee candidate_participant=assistant
@gr.b5cc7ad09994be35428cb76f sem.conversation_possessive turn=$syntax.turn.1 current=$official.current possessor=$gr.f06c21532623f49de474a7e8 possessed=$x3
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
