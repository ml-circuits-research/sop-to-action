# A7 native observation realization

A6 input identity: {"kind":"sqlite","a6Fixture":"sqlite-read-multiple-values.md","a6FixtureDigest":"a1134861c01da246c6501635646fff909e1fa187a65a058b32f2d17a5ec6f024","a6CircuitDigest":"5ef750c57cf9b18ea8efcbeb9b9ce86a035588655472d709a6184bb943d477c0","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84"}

Controlled native input uses existing observations from the pinned local SQLite release.

## Request

```sop
@context dialogue.current position=1 speaker=user
@question syntax.clause form=interrogative verb="is" subject=$property complement=$question_word
@question_word syntax.nominal head="What"
@property syntax.nominal dependent="the" head="official language"
@owner syntax.nominal head="Papua New Guinea"
@of syntax.relation from=$property to=$owner marker="of"
@syntax.turn.1 turn.syntax_input
@gr.25f340d42c6a80be2a1a14a5 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$context clause=$question form=interrogative observed_verb="is" illocution=unknown
@gr.bb49b63e9e7f910ebc441838 sem.request_goal candidate=$gr.25f340d42c6a80be2a1a14a5 turn=$syntax.turn.1 clause=$question
@gr.73303e899ac34238c9076879 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$of syntax=$owner syntax=$property syntax=$question syntax=$question_word clause=$question goal=$gr.bb49b63e9e7f910ebc441838
@information.what lex.information_form lead="what" site=head site=dependent kind=value
@gr.61ab8a087078bd7eff7161cc sem.information_demand goal=$gr.bb49b63e9e7f910ebc441838 clause=$question scope=matrix port=complement site=head owner=$question_word lexeme=$information.what kind=value status=candidate
@lex.official_language relation.lexeme head="official language" predicate="http://www.wikidata.org/prop/direct/P37" namespace="http://www.wikidata.org/entity/" source=wikidata5m
@native_relation.property_of sem.native_relation_policy slot=subject slot=complement marker=of determiner=the
@gr.5e226a9839ae78fa863cbf33 sem.native_relation_scope goal=$gr.bb49b63e9e7f910ebc441838 clause=$question property=$property owner=$owner relation=$of slot=subject lexeme=$lex.official_language policy=$native_relation.property_of
@gr.82a5a785911e3c8052f712fb sem.native_relation_request scope=$gr.5e226a9839ae78fa863cbf33 nominal=$owner label="Papua New Guinea" origin=explicit
@gr.82a5a785911e3c8052f712fb.receipt sem.native_relation_receipt request=$gr.82a5a785911e3c8052f712fb status=supported subject="http://www.wikidata.org/entity/Q691" edge=$wikidata5m.16756316 edge=$wikidata5m.16756346 edge=$wikidata5m.16756315 edge=$wikidata5m.16756372
@wikidata5m.16756316 kb.edge subject="http://www.wikidata.org/entity/Q691" predicate="http://www.wikidata.org/prop/direct/P37" object="http://www.wikidata.org/entity/Q25044405" source=wikidata5m source_id="edges.csv:16756316"
@wikidata5m.16756346 kb.edge subject="http://www.wikidata.org/entity/Q691" predicate="http://www.wikidata.org/prop/direct/P37" object="http://www.wikidata.org/entity/Q33617" source=wikidata5m source_id="edges.csv:16756346"
@wikidata5m.16756315 kb.edge subject="http://www.wikidata.org/entity/Q691" predicate="http://www.wikidata.org/prop/direct/P37" object="http://www.wikidata.org/entity/Q34159" source=wikidata5m source_id="edges.csv:16756315"
@wikidata5m.16756372 kb.edge subject="http://www.wikidata.org/entity/Q691" predicate="http://www.wikidata.org/prop/direct/P37" object="http://www.wikidata.org/entity/Q1860" source=wikidata5m source_id="edges.csv:16756372"
@gr.cef082832c1ff428ca244154 sem.native_relation_evidence request=$gr.82a5a785911e3c8052f712fb receipt=$gr.82a5a785911e3c8052f712fb.receipt edge=$wikidata5m.16756316
@gr.ad1ac98f77883bdcc6866291 sem.native_relation_evidence request=$gr.82a5a785911e3c8052f712fb receipt=$gr.82a5a785911e3c8052f712fb.receipt edge=$wikidata5m.16756346
@gr.2432b889f4b9db7fed9fe83d sem.native_relation_evidence request=$gr.82a5a785911e3c8052f712fb receipt=$gr.82a5a785911e3c8052f712fb.receipt edge=$wikidata5m.16756315
@gr.ae83ea5d1fd8963deddb9acd sem.native_relation_evidence request=$gr.82a5a785911e3c8052f712fb receipt=$gr.82a5a785911e3c8052f712fb.receipt edge=$wikidata5m.16756372
@gr.531168a56c3297ad696efaa4 sem.native_relation_assessment scope=$gr.5e226a9839ae78fa863cbf33 status=supported
@gr.017753353eaaec02f15406ac plan.goal_obligation goal=$gr.bb49b63e9e7f910ebc441838 turn=$syntax.turn.1 candidate=$gr.25f340d42c6a80be2a1a14a5 clause=$question disposition=open refinement=information_question information_demand=$gr.61ab8a087078bd7eff7161cc relation_scope=$gr.5e226a9839ae78fa863cbf33 relation_assessment=$gr.531168a56c3297ad696efaa4 relation_request=$gr.82a5a785911e3c8052f712fb relation_receipt=$gr.82a5a785911e3c8052f712fb.receipt relation_evidence=$gr.2432b889f4b9db7fed9fe83d relation_evidence=$gr.ad1ac98f77883bdcc6866291 relation_evidence=$gr.ae83ea5d1fd8963deddb9acd relation_evidence=$gr.cef082832c1ff428ca244154
@gr.167edc446c1d8207e2783e3f plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.73303e899ac34238c9076879 status=goal_hypotheses obligation=$gr.017753353eaaec02f15406ac
@gr.0fb93788c0ee471852f3f233 plan.declarative_read_step obligation=$gr.017753353eaaec02f15406ac turn=$syntax.turn.1 scope=$gr.5e226a9839ae78fa863cbf33 assessment=$gr.531168a56c3297ad696efaa4 subject="http://www.wikidata.org/entity/Q691" predicate="http://www.wikidata.org/prop/direct/P37" evidence=$gr.2432b889f4b9db7fed9fe83d evidence=$gr.ad1ac98f77883bdcc6866291 evidence=$gr.ae83ea5d1fd8963deddb9acd evidence=$gr.cef082832c1ff428ca244154 edge=$wikidata5m.16756315 edge=$wikidata5m.16756316 edge=$wikidata5m.16756346 edge=$wikidata5m.16756372 value_demand=$gr.61ab8a087078bd7eff7161cc result_role=candidate_evidence
@gr.9134ec8f62000aa477edd979 plan.goal_refinement obligation=$gr.017753353eaaec02f15406ac turn=$syntax.turn.1 method=observed_relation_read status=refined step=$gr.0fb93788c0ee471852f3f233
@gr.3d2e4c945b4124a2b46a60f5 plan.refinement_receipt preservation=$gr.167edc446c1d8207e2783e3f turn=$syntax.turn.1 status=refined refinement=$gr.9134ec8f62000aa477edd979
@native_lowering.captured_read lower.native_signature method=observed_relation_read operation=project_relation_observations purity=local_projection
@native_lowering.captured_read.subject lower.native_port signature=$native_lowering.captured_read name=subject source_slot=subject kind=string
@native_lowering.captured_read.predicate lower.native_port signature=$native_lowering.captured_read name=predicate source_slot=predicate kind=string
@native_lowering.captured_read.evidence lower.native_port signature=$native_lowering.captured_read name=evidence source_slot=evidence kind=reference
@native_lowering.captured_read.edges lower.native_port signature=$native_lowering.captured_read name=edges source_slot=edge kind=reference
@gr.36a4aed0b5391b2f2a09759b lower.invocation_argument port=$native_lowering.captured_read.subject step=$gr.0fb93788c0ee471852f3f233 text="http://www.wikidata.org/entity/Q691"
@gr.a4bf17119308e5efbb67595b lower.invocation_argument port=$native_lowering.captured_read.evidence step=$gr.0fb93788c0ee471852f3f233 reference=$gr.2432b889f4b9db7fed9fe83d reference=$gr.ad1ac98f77883bdcc6866291 reference=$gr.ae83ea5d1fd8963deddb9acd reference=$gr.cef082832c1ff428ca244154
@gr.8fe07b954a92597187dadb51 lower.observation_destination step=$gr.0fb93788c0ee471852f3f233 obligation=$gr.017753353eaaec02f15406ac turn=$syntax.turn.1 scope=$gr.5e226a9839ae78fa863cbf33 value_demand=$gr.61ab8a087078bd7eff7161cc result_role=candidate_evidence
@gr.d8d217065d1b3250e6745738 lower.invocation_argument port=$native_lowering.captured_read.predicate step=$gr.0fb93788c0ee471852f3f233 text="http://www.wikidata.org/prop/direct/P37"
@gr.a602dede90b7fd6e7fe51698 lower.invocation_argument port=$native_lowering.captured_read.edges step=$gr.0fb93788c0ee471852f3f233 reference=$wikidata5m.16756315 reference=$wikidata5m.16756316 reference=$wikidata5m.16756346 reference=$wikidata5m.16756372
@gr.aa053432f40b134620864ad9 lower.local_invocation signature=$native_lowering.captured_read refinement=$gr.9134ec8f62000aa477edd979 obligation=$gr.017753353eaaec02f15406ac step=$gr.0fb93788c0ee471852f3f233 turn=$syntax.turn.1 argument=$gr.36a4aed0b5391b2f2a09759b argument=$gr.a4bf17119308e5efbb67595b argument=$gr.a602dede90b7fd6e7fe51698 argument=$gr.d8d217065d1b3250e6745738 destination=$gr.8fe07b954a92597187dadb51
@gr.aacd29e85b742d93e87d5385 lower.refinement_disposition refinement=$gr.9134ec8f62000aa477edd979 obligation=$gr.017753353eaaec02f15406ac turn=$syntax.turn.1 invocation=$gr.aa053432f40b134620864ad9 status=lowered
@gr.0c62eae86156d00d3e4fb7a1 lower.lowering_receipt refinement=$gr.3d2e4c945b4124a2b46a60f5 turn=$syntax.turn.1 status=lowered disposition=$gr.aacd29e85b742d93e87d5385
@gr.3521fd467c6b9b1ed2d3a565 exec.observed_relation_value invocation=$gr.aa053432f40b134620864ad9 destination=$gr.8fe07b954a92597187dadb51 obligation=$gr.017753353eaaec02f15406ac turn=$syntax.turn.1 edge=$wikidata5m.16756315 evidence=$gr.2432b889f4b9db7fed9fe83d subject="http://www.wikidata.org/entity/Q691" predicate="http://www.wikidata.org/prop/direct/P37" object="http://www.wikidata.org/entity/Q34159" source=wikidata5m source_id="edges.csv:16756315" result_role=candidate_evidence
@gr.613f67c4549714bf6be9cdad exec.observed_relation_value invocation=$gr.aa053432f40b134620864ad9 destination=$gr.8fe07b954a92597187dadb51 obligation=$gr.017753353eaaec02f15406ac turn=$syntax.turn.1 edge=$wikidata5m.16756316 evidence=$gr.cef082832c1ff428ca244154 subject="http://www.wikidata.org/entity/Q691" predicate="http://www.wikidata.org/prop/direct/P37" object="http://www.wikidata.org/entity/Q25044405" source=wikidata5m source_id="edges.csv:16756316" result_role=candidate_evidence
@gr.fb6b769006f1d60481e06dd8 exec.observed_relation_value invocation=$gr.aa053432f40b134620864ad9 destination=$gr.8fe07b954a92597187dadb51 obligation=$gr.017753353eaaec02f15406ac turn=$syntax.turn.1 edge=$wikidata5m.16756346 evidence=$gr.ad1ac98f77883bdcc6866291 subject="http://www.wikidata.org/entity/Q691" predicate="http://www.wikidata.org/prop/direct/P37" object="http://www.wikidata.org/entity/Q33617" source=wikidata5m source_id="edges.csv:16756346" result_role=candidate_evidence
@gr.b903fef75206c83f746078ba exec.observed_relation_value invocation=$gr.aa053432f40b134620864ad9 destination=$gr.8fe07b954a92597187dadb51 obligation=$gr.017753353eaaec02f15406ac turn=$syntax.turn.1 edge=$wikidata5m.16756372 evidence=$gr.ae83ea5d1fd8963deddb9acd subject="http://www.wikidata.org/entity/Q691" predicate="http://www.wikidata.org/prop/direct/P37" object="http://www.wikidata.org/entity/Q1860" source=wikidata5m source_id="edges.csv:16756372" result_role=candidate_evidence
@gr.13bfa2d390ba6b31006cdd47 exec.observation_execution_disposition lowering=$gr.aacd29e85b742d93e87d5385 obligation=$gr.017753353eaaec02f15406ac turn=$syntax.turn.1 invocation=$gr.aa053432f40b134620864ad9 status=projected result=$gr.3521fd467c6b9b1ed2d3a565 result=$gr.613f67c4549714bf6be9cdad result=$gr.b903fef75206c83f746078ba result=$gr.fb6b769006f1d60481e06dd8
@gr.2e718ddb84c047cc55de79b6 exec.observation_execution_receipt lowering=$gr.0c62eae86156d00d3e4fb7a1 turn=$syntax.turn.1 status=projected disposition=$gr.13bfa2d390ba6b31006cdd47
```

## Result

Render concise English justified by the scoped observations. Retain multiple values and outstanding goals. Use trusted display labels where available. Report no unsupported claim or completed action.
