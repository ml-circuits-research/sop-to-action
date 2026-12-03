# A7 native observation realization

A6 input identity: {"kind":"sqlite","a6Fixture":"sqlite-read-author.md","a6FixtureDigest":"46071c8fd0db16d8d15035e4316ed63dccead3b200493559107ff310a8d5f8fc","a6CircuitDigest":"c64cf17c8c546cb8a51563bf6b3d300b5ebfc2b9385e3a3957c7d959b5a1ead8","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84"}

Controlled native input uses existing observations from the pinned local SQLite release.

## Request

```sop
@context dialogue.current position=1 speaker=user
@question syntax.clause form=interrogative verb="is" subject=$property complement=$question_word
@question_word syntax.nominal head="What"
@property syntax.nominal dependent="the" head="author"
@owner syntax.nominal head="Pride and Prejudice"
@of syntax.relation from=$property to=$owner marker="of"
@syntax.turn.1 turn.syntax_input
@gr.25f340d42c6a80be2a1a14a5 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$context clause=$question form=interrogative observed_verb="is" illocution=unknown
@gr.bb49b63e9e7f910ebc441838 sem.request_goal candidate=$gr.25f340d42c6a80be2a1a14a5 turn=$syntax.turn.1 clause=$question
@gr.73303e899ac34238c9076879 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$of syntax=$owner syntax=$property syntax=$question syntax=$question_word clause=$question goal=$gr.bb49b63e9e7f910ebc441838
@information.what lex.information_form lead="what" site=head site=dependent kind=value
@gr.61ab8a087078bd7eff7161cc sem.information_demand goal=$gr.bb49b63e9e7f910ebc441838 clause=$question scope=matrix port=complement site=head owner=$question_word lexeme=$information.what kind=value status=candidate
@lex.author relation.lexeme head="author" predicate="http://www.wikidata.org/prop/direct/P50" namespace="http://www.wikidata.org/entity/" source=wikidata5m
@native_relation.property_of sem.native_relation_policy slot=subject slot=complement marker=of determiner=the
@gr.d519d9513d2af88f66cf5fe0 sem.native_relation_scope goal=$gr.bb49b63e9e7f910ebc441838 clause=$question property=$property owner=$owner relation=$of slot=subject lexeme=$lex.author policy=$native_relation.property_of
@gr.ec0eef1f4721dc2fabbbdfc2 sem.native_relation_request scope=$gr.d519d9513d2af88f66cf5fe0 nominal=$owner label="Pride and Prejudice" origin=explicit
@gr.ec0eef1f4721dc2fabbbdfc2.receipt sem.native_relation_receipt request=$gr.ec0eef1f4721dc2fabbbdfc2 status=supported subject="http://www.wikidata.org/entity/Q170583" edge=$wikidata5m.3791106
@wikidata5m.3791106 kb.edge subject="http://www.wikidata.org/entity/Q170583" predicate="http://www.wikidata.org/prop/direct/P50" object="http://www.wikidata.org/entity/Q36322" source=wikidata5m source_id="edges.csv:3791106"
@gr.78c0351e8d2a522bd8688882 sem.native_relation_evidence request=$gr.ec0eef1f4721dc2fabbbdfc2 receipt=$gr.ec0eef1f4721dc2fabbbdfc2.receipt edge=$wikidata5m.3791106
@gr.f2be2d47785842538c529838 sem.native_relation_assessment scope=$gr.d519d9513d2af88f66cf5fe0 status=supported
@gr.256e7cc5d336d99cf925ca0d plan.goal_obligation goal=$gr.bb49b63e9e7f910ebc441838 turn=$syntax.turn.1 candidate=$gr.25f340d42c6a80be2a1a14a5 clause=$question disposition=open refinement=information_question information_demand=$gr.61ab8a087078bd7eff7161cc relation_scope=$gr.d519d9513d2af88f66cf5fe0 relation_assessment=$gr.f2be2d47785842538c529838 relation_request=$gr.ec0eef1f4721dc2fabbbdfc2 relation_receipt=$gr.ec0eef1f4721dc2fabbbdfc2.receipt relation_evidence=$gr.78c0351e8d2a522bd8688882
@gr.669e1d4e7bb45be3e0360d37 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.73303e899ac34238c9076879 status=goal_hypotheses obligation=$gr.256e7cc5d336d99cf925ca0d
@gr.ee62e4423d99f5046b312a1e plan.declarative_read_step obligation=$gr.256e7cc5d336d99cf925ca0d turn=$syntax.turn.1 scope=$gr.d519d9513d2af88f66cf5fe0 assessment=$gr.f2be2d47785842538c529838 subject="http://www.wikidata.org/entity/Q170583" predicate="http://www.wikidata.org/prop/direct/P50" evidence=$gr.78c0351e8d2a522bd8688882 edge=$wikidata5m.3791106 value_demand=$gr.61ab8a087078bd7eff7161cc result_role=candidate_evidence
@gr.f4b26807d0eaad3c77cfda77 plan.goal_refinement obligation=$gr.256e7cc5d336d99cf925ca0d turn=$syntax.turn.1 method=observed_relation_read status=refined step=$gr.ee62e4423d99f5046b312a1e
@gr.3d4f3bcb70816f17bb4b3319 plan.refinement_receipt preservation=$gr.669e1d4e7bb45be3e0360d37 turn=$syntax.turn.1 status=refined refinement=$gr.f4b26807d0eaad3c77cfda77
@native_lowering.captured_read lower.native_signature method=observed_relation_read operation=project_relation_observations purity=local_projection
@native_lowering.captured_read.subject lower.native_port signature=$native_lowering.captured_read name=subject source_slot=subject kind=string
@native_lowering.captured_read.predicate lower.native_port signature=$native_lowering.captured_read name=predicate source_slot=predicate kind=string
@native_lowering.captured_read.evidence lower.native_port signature=$native_lowering.captured_read name=evidence source_slot=evidence kind=reference
@native_lowering.captured_read.edges lower.native_port signature=$native_lowering.captured_read name=edges source_slot=edge kind=reference
@gr.3889c22ad4618b64b5308542 lower.invocation_argument port=$native_lowering.captured_read.subject step=$gr.ee62e4423d99f5046b312a1e text="http://www.wikidata.org/entity/Q170583"
@gr.eccde7f0a54c115694cf81d4 lower.invocation_argument port=$native_lowering.captured_read.evidence step=$gr.ee62e4423d99f5046b312a1e reference=$gr.78c0351e8d2a522bd8688882
@gr.cff013b7570a41ff04d35f57 lower.observation_destination step=$gr.ee62e4423d99f5046b312a1e obligation=$gr.256e7cc5d336d99cf925ca0d turn=$syntax.turn.1 scope=$gr.d519d9513d2af88f66cf5fe0 value_demand=$gr.61ab8a087078bd7eff7161cc result_role=candidate_evidence
@gr.f02dcd0701cdcbf811163e13 lower.invocation_argument port=$native_lowering.captured_read.predicate step=$gr.ee62e4423d99f5046b312a1e text="http://www.wikidata.org/prop/direct/P50"
@gr.cec66ee7bfe30535fb553051 lower.invocation_argument port=$native_lowering.captured_read.edges step=$gr.ee62e4423d99f5046b312a1e reference=$wikidata5m.3791106
@gr.7179baff4f0e0105e83e8f65 lower.local_invocation signature=$native_lowering.captured_read refinement=$gr.f4b26807d0eaad3c77cfda77 obligation=$gr.256e7cc5d336d99cf925ca0d step=$gr.ee62e4423d99f5046b312a1e turn=$syntax.turn.1 argument=$gr.3889c22ad4618b64b5308542 argument=$gr.cec66ee7bfe30535fb553051 argument=$gr.eccde7f0a54c115694cf81d4 argument=$gr.f02dcd0701cdcbf811163e13 destination=$gr.cff013b7570a41ff04d35f57
@gr.f4961755ee2e319eeccbea73 lower.refinement_disposition refinement=$gr.f4b26807d0eaad3c77cfda77 obligation=$gr.256e7cc5d336d99cf925ca0d turn=$syntax.turn.1 invocation=$gr.7179baff4f0e0105e83e8f65 status=lowered
@gr.f8006c7c24e3efc6f20e35d5 lower.lowering_receipt refinement=$gr.3d4f3bcb70816f17bb4b3319 turn=$syntax.turn.1 status=lowered disposition=$gr.f4961755ee2e319eeccbea73
@gr.b967bf832a73be482ecab67d exec.observed_relation_value invocation=$gr.7179baff4f0e0105e83e8f65 destination=$gr.cff013b7570a41ff04d35f57 obligation=$gr.256e7cc5d336d99cf925ca0d turn=$syntax.turn.1 edge=$wikidata5m.3791106 evidence=$gr.78c0351e8d2a522bd8688882 subject="http://www.wikidata.org/entity/Q170583" predicate="http://www.wikidata.org/prop/direct/P50" object="http://www.wikidata.org/entity/Q36322" source=wikidata5m source_id="edges.csv:3791106" result_role=candidate_evidence
@gr.4d4033135dadab607125e8de exec.observation_execution_disposition lowering=$gr.f4961755ee2e319eeccbea73 obligation=$gr.256e7cc5d336d99cf925ca0d turn=$syntax.turn.1 invocation=$gr.7179baff4f0e0105e83e8f65 status=projected result=$gr.b967bf832a73be482ecab67d
@gr.84d409589ffe6c33ff1c9cb2 exec.observation_execution_receipt lowering=$gr.f8006c7c24e3efc6f20e35d5 turn=$syntax.turn.1 status=projected disposition=$gr.4d4033135dadab607125e8de
```

## Result

Render concise English justified by the scoped observations. Retain multiple values and outstanding goals. Use trusted display labels where available. Report no unsupported claim or completed action.
