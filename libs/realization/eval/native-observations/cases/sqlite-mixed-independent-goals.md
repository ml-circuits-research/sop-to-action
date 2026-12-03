# A7 native observation realization

A6 input identity: {"kind":"sqlite","a6Fixture":"sqlite-mixed-independent-goals.md","a6FixtureDigest":"32fcdca4cc6e9d96972707b45d2ab74349e35c5810a43e9fe5224268e769023c","a6CircuitDigest":"bd04e084cc38525cd20f6bdec12ac38d1087c5eba3fae3d67d240fee277d5aeb","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84"}

Controlled native input uses existing observations from the pinned local SQLite release.

## Request

```sop
@context dialogue.current position=1 speaker=user
@question syntax.clause form=interrogative verb="is" subject=$property complement=$question_word
@question_word syntax.nominal head="What"
@property syntax.nominal dependent="the" head="capital"
@owner syntax.nominal head="Portuguese Republic"
@of syntax.relation from=$property to=$owner marker="of"
@unrelated syntax.clause form=imperative verb="Record" complement=$artifact
@artifact syntax.nominal head="notes"
@syntax.turn.1 turn.syntax_input
@gr.a62667b94b8b9898383e13e1 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$context clause=$question form=interrogative observed_verb="is" illocution=unknown
@gr.fb7c05ba22ad6a1228c204c5 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$context clause=$unrelated form=imperative observed_verb="Record" illocution=unknown
@gr.3a4e193486b9a8d001ef77ce sem.request_goal candidate=$gr.fb7c05ba22ad6a1228c204c5 turn=$syntax.turn.1 clause=$unrelated
@gr.a03611a19ecac50332d0a6f7 sem.request_goal candidate=$gr.a62667b94b8b9898383e13e1 turn=$syntax.turn.1 clause=$question
@gr.d81f5c524d80fe01eba66410 sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.3a4e193486b9a8d001ef77ce goal=$gr.a03611a19ecac50332d0a6f7
@gr.fa8b4846efd2e149b624104f sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$artifact syntax=$of syntax=$owner syntax=$property syntax=$question syntax=$question_word syntax=$unrelated clause=$question clause=$unrelated goal=$gr.3a4e193486b9a8d001ef77ce goal=$gr.a03611a19ecac50332d0a6f7 goal_group=$gr.d81f5c524d80fe01eba66410
@information.what lex.information_form lead="what" site=head site=dependent kind=value
@gr.c21c3ee4137562e0706cc2b7 sem.information_demand goal=$gr.a03611a19ecac50332d0a6f7 clause=$question scope=matrix port=complement site=head owner=$question_word lexeme=$information.what kind=value status=candidate
@lex.capital relation.lexeme head="capital" predicate="http://www.wikidata.org/prop/direct/P36" namespace="http://www.wikidata.org/entity/" source=wikidata5m
@native_relation.property_of sem.native_relation_policy slot=subject slot=complement marker=of determiner=the
@gr.c97765ffc91feeff4600c850 sem.native_relation_scope goal=$gr.a03611a19ecac50332d0a6f7 clause=$question property=$property owner=$owner relation=$of slot=subject lexeme=$lex.capital policy=$native_relation.property_of
@gr.11ff79f4226814e2a84bb784 sem.native_relation_request scope=$gr.c97765ffc91feeff4600c850 nominal=$owner label="Portuguese Republic" origin=explicit
@gr.11ff79f4226814e2a84bb784.receipt sem.native_relation_receipt request=$gr.11ff79f4226814e2a84bb784 status=supported subject="http://www.wikidata.org/entity/Q45" edge=$wikidata5m.10925404
@wikidata5m.10925404 kb.edge subject="http://www.wikidata.org/entity/Q45" predicate="http://www.wikidata.org/prop/direct/P36" object="http://www.wikidata.org/entity/Q597" source=wikidata5m source_id="edges.csv:10925404"
@gr.8d774f6950b150d0111469a1 sem.native_relation_evidence request=$gr.11ff79f4226814e2a84bb784 receipt=$gr.11ff79f4226814e2a84bb784.receipt edge=$wikidata5m.10925404
@gr.b72f217899beedc410c0f391 sem.native_relation_assessment scope=$gr.c97765ffc91feeff4600c850 status=supported
@gr.c8b3e56efd5a6e9bd4015122 plan.goal_obligation goal=$gr.3a4e193486b9a8d001ef77ce turn=$syntax.turn.1 candidate=$gr.fb7c05ba22ad6a1228c204c5 clause=$unrelated disposition=open refinement=requested_action
@gr.8a5951f9abd789adc5b8e082 plan.goal_obligation goal=$gr.a03611a19ecac50332d0a6f7 turn=$syntax.turn.1 candidate=$gr.a62667b94b8b9898383e13e1 clause=$question disposition=open refinement=information_question information_demand=$gr.c21c3ee4137562e0706cc2b7 relation_scope=$gr.c97765ffc91feeff4600c850 relation_assessment=$gr.b72f217899beedc410c0f391 relation_request=$gr.11ff79f4226814e2a84bb784 relation_receipt=$gr.11ff79f4226814e2a84bb784.receipt relation_evidence=$gr.8d774f6950b150d0111469a1
@gr.1e89c7ad9c27bb98bc4eacd5 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.fa8b4846efd2e149b624104f status=goal_hypotheses goal_group=$gr.d81f5c524d80fe01eba66410 obligation=$gr.8a5951f9abd789adc5b8e082 obligation=$gr.c8b3e56efd5a6e9bd4015122
@gr.ab503064f088185885e11712 plan.refinement_blocker obligation=$gr.c8b3e56efd5a6e9bd4015122 reason=method_missing
@gr.72d5ab3b9b5e0840892cc687 plan.declarative_read_step obligation=$gr.8a5951f9abd789adc5b8e082 turn=$syntax.turn.1 scope=$gr.c97765ffc91feeff4600c850 assessment=$gr.b72f217899beedc410c0f391 subject="http://www.wikidata.org/entity/Q45" predicate="http://www.wikidata.org/prop/direct/P36" evidence=$gr.8d774f6950b150d0111469a1 edge=$wikidata5m.10925404 value_demand=$gr.c21c3ee4137562e0706cc2b7 result_role=candidate_evidence
@gr.ce36d04d2257c92ed6b9d3a9 plan.goal_refinement obligation=$gr.8a5951f9abd789adc5b8e082 turn=$syntax.turn.1 method=observed_relation_read status=refined step=$gr.72d5ab3b9b5e0840892cc687
@gr.7f0756fdaca025e03e3a5c62 plan.goal_refinement obligation=$gr.c8b3e56efd5a6e9bd4015122 turn=$syntax.turn.1 status=pending reason=method_missing blocker=$gr.ab503064f088185885e11712
@gr.b2a02f8156c8a6e8508063c4 plan.refinement_receipt preservation=$gr.1e89c7ad9c27bb98bc4eacd5 turn=$syntax.turn.1 status=mixed refinement=$gr.7f0756fdaca025e03e3a5c62 refinement=$gr.ce36d04d2257c92ed6b9d3a9
@native_lowering.captured_read lower.native_signature method=observed_relation_read operation=project_relation_observations purity=local_projection
@native_lowering.captured_read.subject lower.native_port signature=$native_lowering.captured_read name=subject source_slot=subject kind=string
@native_lowering.captured_read.predicate lower.native_port signature=$native_lowering.captured_read name=predicate source_slot=predicate kind=string
@native_lowering.captured_read.evidence lower.native_port signature=$native_lowering.captured_read name=evidence source_slot=evidence kind=reference
@native_lowering.captured_read.edges lower.native_port signature=$native_lowering.captured_read name=edges source_slot=edge kind=reference
@gr.41ca824d96519fd3deaf11b0 lower.invocation_argument port=$native_lowering.captured_read.subject step=$gr.72d5ab3b9b5e0840892cc687 text="http://www.wikidata.org/entity/Q45"
@gr.1fef13aaf6e4910302491428 lower.invocation_argument port=$native_lowering.captured_read.evidence step=$gr.72d5ab3b9b5e0840892cc687 reference=$gr.8d774f6950b150d0111469a1
@gr.4f67fa35019a937246ab2e77 lower.observation_destination step=$gr.72d5ab3b9b5e0840892cc687 obligation=$gr.8a5951f9abd789adc5b8e082 turn=$syntax.turn.1 scope=$gr.c97765ffc91feeff4600c850 value_demand=$gr.c21c3ee4137562e0706cc2b7 result_role=candidate_evidence
@gr.0a88a17903bcb9457ebf5dbb lower.invocation_argument port=$native_lowering.captured_read.predicate step=$gr.72d5ab3b9b5e0840892cc687 text="http://www.wikidata.org/prop/direct/P36"
@gr.28c973cea7f252d4db0311af lower.invocation_argument port=$native_lowering.captured_read.edges step=$gr.72d5ab3b9b5e0840892cc687 reference=$wikidata5m.10925404
@gr.c33c48cfb755d4e66575c613 lower.local_invocation signature=$native_lowering.captured_read refinement=$gr.ce36d04d2257c92ed6b9d3a9 obligation=$gr.8a5951f9abd789adc5b8e082 step=$gr.72d5ab3b9b5e0840892cc687 turn=$syntax.turn.1 argument=$gr.0a88a17903bcb9457ebf5dbb argument=$gr.1fef13aaf6e4910302491428 argument=$gr.28c973cea7f252d4db0311af argument=$gr.41ca824d96519fd3deaf11b0 destination=$gr.4f67fa35019a937246ab2e77
@gr.ac162ec94f347e0701c1240d lower.refinement_disposition refinement=$gr.ce36d04d2257c92ed6b9d3a9 obligation=$gr.8a5951f9abd789adc5b8e082 turn=$syntax.turn.1 invocation=$gr.c33c48cfb755d4e66575c613 status=lowered
@gr.0851b18479d93aee472ac69d lower.refinement_disposition refinement=$gr.7f0756fdaca025e03e3a5c62 obligation=$gr.c8b3e56efd5a6e9bd4015122 turn=$syntax.turn.1 status=pending reason=method_missing
@gr.9e442ea1b6808293706dbb3e lower.lowering_receipt refinement=$gr.b2a02f8156c8a6e8508063c4 turn=$syntax.turn.1 status=mixed disposition=$gr.0851b18479d93aee472ac69d disposition=$gr.ac162ec94f347e0701c1240d
@gr.2d30a670f498fe4cf4a198ed exec.observed_relation_value invocation=$gr.c33c48cfb755d4e66575c613 destination=$gr.4f67fa35019a937246ab2e77 obligation=$gr.8a5951f9abd789adc5b8e082 turn=$syntax.turn.1 edge=$wikidata5m.10925404 evidence=$gr.8d774f6950b150d0111469a1 subject="http://www.wikidata.org/entity/Q45" predicate="http://www.wikidata.org/prop/direct/P36" object="http://www.wikidata.org/entity/Q597" source=wikidata5m source_id="edges.csv:10925404" result_role=candidate_evidence
@gr.6fb71640cba4e969b434c36c exec.observation_execution_disposition lowering=$gr.ac162ec94f347e0701c1240d obligation=$gr.8a5951f9abd789adc5b8e082 turn=$syntax.turn.1 invocation=$gr.c33c48cfb755d4e66575c613 status=projected result=$gr.2d30a670f498fe4cf4a198ed
@gr.91f1564f002ffeff6ae5e4f6 exec.observation_execution_disposition lowering=$gr.0851b18479d93aee472ac69d obligation=$gr.c8b3e56efd5a6e9bd4015122 turn=$syntax.turn.1 status=pending reason=method_missing
@gr.e8bc63361545963dc4421284 exec.observation_execution_receipt lowering=$gr.9e442ea1b6808293706dbb3e turn=$syntax.turn.1 status=mixed disposition=$gr.6fb71640cba4e969b434c36c disposition=$gr.91f1564f002ffeff6ae5e4f6
```

## Result

Render concise English justified by the scoped observations. Retain multiple values and outstanding goals. Use trusted display labels where available. Report no unsupported claim or completed action.
