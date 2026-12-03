# A6 native observations

A5 input identity: {"kind":"official","a5Fixture":"mtbench-0075-02.md","a5FixtureDigest":"f8bd19a7fbfc4189710163ef02427eb3e060ff2ae3a5b2846da22c06d31978ad","a5CircuitDigest":"915b926f017554efe90614b0264455a6b9b10c7a5c16a6f8ecef9a813b6bb4b9","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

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
@gr.d847e5f295dc1940a71dff05 plan.goal_obligation goal=$gr.bbf5e57db2745baee872bccc turn=$syntax.turn.1 candidate=$gr.83907ee3fa72e290f7c02ea5 clause=$x0 disposition=open refinement=requested_action conversation_role=$gr.f06c21532623f49de474a7e8
@gr.53de231579db969d1dc151f4 plan.goal_obligation goal=$gr.d4ce69f43e26590a28c0dfb0 turn=$syntax.turn.1 candidate=$gr.001d8ac140d33c3c86187a78 clause=$x4 disposition=open refinement=requested_action
@gr.2a8b484bb2decd34b8208a98 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.dcf9baf3ca8b8c73216837e3 status=goal_hypotheses goal_group=$gr.9dec5cbdc3ff65fcca98423b obligation=$gr.53de231579db969d1dc151f4 obligation=$gr.d847e5f295dc1940a71dff05
@gr.486c725606c41ce7a1a78bd3 plan.refinement_blocker obligation=$gr.d847e5f295dc1940a71dff05 reason=method_missing
@gr.d8b223d1ce0fb7f5f4a65524 plan.refinement_blocker obligation=$gr.53de231579db969d1dc151f4 reason=method_missing
@gr.5c1f189b30205837822a2302 plan.goal_refinement obligation=$gr.d847e5f295dc1940a71dff05 turn=$syntax.turn.1 status=pending reason=method_missing blocker=$gr.486c725606c41ce7a1a78bd3
@gr.8f4046391dd0d3f3a7bf4174 plan.goal_refinement obligation=$gr.53de231579db969d1dc151f4 turn=$syntax.turn.1 status=pending reason=method_missing blocker=$gr.d8b223d1ce0fb7f5f4a65524
@gr.84b936e96131e09ce5669c3a plan.refinement_receipt preservation=$gr.2a8b484bb2decd34b8208a98 turn=$syntax.turn.1 status=pending refinement=$gr.5c1f189b30205837822a2302 refinement=$gr.8f4046391dd0d3f3a7bf4174
@gr.133a2bc7e46a03a68a55acfd lower.refinement_disposition refinement=$gr.5c1f189b30205837822a2302 obligation=$gr.d847e5f295dc1940a71dff05 turn=$syntax.turn.1 status=pending reason=method_missing
@gr.0acbe6a5c17126a4dc119472 lower.refinement_disposition refinement=$gr.8f4046391dd0d3f3a7bf4174 obligation=$gr.53de231579db969d1dc151f4 turn=$syntax.turn.1 status=pending reason=method_missing
@gr.8ff409e47b1d8239a2c9173a lower.lowering_receipt refinement=$gr.84b936e96131e09ce5669c3a turn=$syntax.turn.1 status=pending disposition=$gr.0acbe6a5c17126a4dc119472 disposition=$gr.133a2bc7e46a03a68a55acfd
```

## Result

Project the exact originally captured edge values to each local invocation’s candidate-evidence destination. Preserve pending and missing inputs. Report no final answer, external action, or new fact.
