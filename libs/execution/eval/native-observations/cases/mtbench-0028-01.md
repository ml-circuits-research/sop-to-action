# A6 native observations

A5 input identity: {"kind":"official","a5Fixture":"mtbench-0028-01.md","a5FixtureDigest":"1a6ac12c5c6fa65859145c35873835b37210e1e0a5be10f1ab36515d1ea9dab6","a5CircuitDigest":"c530b44c5655396ceb1499bb963a738891f4b411eaec66be27e94e174d3bebf1","pool":"mtbench"}

Native benchmark adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@x0 syntax.nominal dependent="Which" head="word"
@x1 syntax.clause form=interrogative auxiliary="does" negation="not" verb="belong" complement=$x0
@x2 syntax.relation marker="with" from=$x1 to=$x3
@x3 syntax.nominal dependent="the" head="others"
@x4 syntax.clause form=imperative discourse="tyre" verb="steering" complement=$x8
@x5 syntax.nominal head="wheel"
@x6 syntax.nominal head="car"
@x7 syntax.nominal head="engine"
@x8 syntax.coordination conjunct=$x5 conjunct=$x6 conjunct=$x7
@official.current dialogue.current position=1 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.c99fe564bee1599031d5f112 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x1 form=interrogative observed_verb="belong" illocution=unknown
@gr.fe6ee4dae60e54b9edd72e10 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$official.current clause=$x4 form=imperative observed_verb="steering" illocution=unknown
@gr.12b9d51264d6d61555016f30 sem.request_goal candidate=$gr.c99fe564bee1599031d5f112 turn=$syntax.turn.1 clause=$x1
@gr.afaa29f54dfe6c80f09ab09a sem.request_goal candidate=$gr.fe6ee4dae60e54b9edd72e10 turn=$syntax.turn.1 clause=$x4
@gr.73b3a22d9608b9272117b978 sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.12b9d51264d6d61555016f30 goal=$gr.afaa29f54dfe6c80f09ab09a
@gr.673639cb5e0e45c2769a0750 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$x0 syntax=$x1 syntax=$x2 syntax=$x3 syntax=$x4 syntax=$x5 syntax=$x6 syntax=$x7 syntax=$x8 clause=$x1 clause=$x4 goal=$gr.12b9d51264d6d61555016f30 goal=$gr.afaa29f54dfe6c80f09ab09a goal_group=$gr.73b3a22d9608b9272117b978
@information.which lex.information_form lead="which" site=head site=dependent kind=selection
@gr.a1418a311d01551d3792c524 sem.information_demand goal=$gr.12b9d51264d6d61555016f30 clause=$x1 scope=matrix port=complement site=dependent owner=$x0 lexeme=$information.which kind=selection status=candidate
@gr.dd5371cb886913c5db98dbb4 plan.goal_obligation goal=$gr.12b9d51264d6d61555016f30 turn=$syntax.turn.1 candidate=$gr.c99fe564bee1599031d5f112 clause=$x1 disposition=open refinement=information_question information_demand=$gr.a1418a311d01551d3792c524
@gr.e008421ca60c947aa9273fc5 plan.goal_obligation goal=$gr.afaa29f54dfe6c80f09ab09a turn=$syntax.turn.1 candidate=$gr.fe6ee4dae60e54b9edd72e10 clause=$x4 disposition=open refinement=requested_action
@gr.08840e62cdd94c9c333d007a plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.673639cb5e0e45c2769a0750 status=goal_hypotheses goal_group=$gr.73b3a22d9608b9272117b978 obligation=$gr.dd5371cb886913c5db98dbb4 obligation=$gr.e008421ca60c947aa9273fc5
@gr.f8d1c0d9e429fb2f42b8bfdf plan.refinement_blocker obligation=$gr.dd5371cb886913c5db98dbb4 reason=method_missing
@gr.97ae491c83fc02083392633a plan.refinement_blocker obligation=$gr.e008421ca60c947aa9273fc5 reason=method_missing
@gr.90f85ae422875f382d782a5f plan.goal_refinement obligation=$gr.dd5371cb886913c5db98dbb4 turn=$syntax.turn.1 status=pending reason=method_missing blocker=$gr.f8d1c0d9e429fb2f42b8bfdf
@gr.ec246296b52c04b42d9e9393 plan.goal_refinement obligation=$gr.e008421ca60c947aa9273fc5 turn=$syntax.turn.1 status=pending reason=method_missing blocker=$gr.97ae491c83fc02083392633a
@gr.5ee23bdf3085a496c1e08046 plan.refinement_receipt preservation=$gr.08840e62cdd94c9c333d007a turn=$syntax.turn.1 status=pending refinement=$gr.90f85ae422875f382d782a5f refinement=$gr.ec246296b52c04b42d9e9393
@gr.13d3f74bea2e8289920b7b8a lower.refinement_disposition refinement=$gr.90f85ae422875f382d782a5f obligation=$gr.dd5371cb886913c5db98dbb4 turn=$syntax.turn.1 status=pending reason=method_missing
@gr.8c422f5e8323edc9c2f6e55e lower.refinement_disposition refinement=$gr.ec246296b52c04b42d9e9393 obligation=$gr.e008421ca60c947aa9273fc5 turn=$syntax.turn.1 status=pending reason=method_missing
@gr.8aa15eec5303f3d6b39d97c8 lower.lowering_receipt refinement=$gr.5ee23bdf3085a496c1e08046 turn=$syntax.turn.1 status=pending disposition=$gr.13d3f74bea2e8289920b7b8a disposition=$gr.8c422f5e8323edc9c2f6e55e
```

## Result

Project the exact originally captured edge values to each local invocation’s candidate-evidence destination. Preserve pending and missing inputs. Report no final answer, external action, or new fact.
