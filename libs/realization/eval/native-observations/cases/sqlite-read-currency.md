# A7 native observation realization

A6 input identity: {"kind":"sqlite","a6Fixture":"sqlite-read-currency.md","a6FixtureDigest":"ac3f5045140910997f77949b57451640335b595e695e49b0ee5aaea6c8adc055","a6CircuitDigest":"c9c806dc7cfde2ba57a49e2e0bcb9fb9488bf5e91a492f1748eb400d74f4d61c","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84"}

Controlled native input uses existing observations from the pinned local SQLite release.

## Request

```sop
@context dialogue.current position=1 speaker=user
@question syntax.clause form=interrogative verb="is" subject=$property complement=$question_word
@question_word syntax.nominal head="What"
@property syntax.nominal dependent="the" head="currency"
@owner syntax.nominal head="Kingdom of Bhutan"
@of syntax.relation from=$property to=$owner marker="of"
@syntax.turn.1 turn.syntax_input
@gr.25f340d42c6a80be2a1a14a5 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$context clause=$question form=interrogative observed_verb="is" illocution=unknown
@gr.bb49b63e9e7f910ebc441838 sem.request_goal candidate=$gr.25f340d42c6a80be2a1a14a5 turn=$syntax.turn.1 clause=$question
@gr.73303e899ac34238c9076879 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$of syntax=$owner syntax=$property syntax=$question syntax=$question_word clause=$question goal=$gr.bb49b63e9e7f910ebc441838
@information.what lex.information_form lead="what" site=head site=dependent kind=value
@gr.61ab8a087078bd7eff7161cc sem.information_demand goal=$gr.bb49b63e9e7f910ebc441838 clause=$question scope=matrix port=complement site=head owner=$question_word lexeme=$information.what kind=value status=candidate
@lex.currency relation.lexeme head="currency" predicate="http://www.wikidata.org/prop/direct/P38" namespace="http://www.wikidata.org/entity/" source=wikidata5m
@native_relation.property_of sem.native_relation_policy slot=subject slot=complement marker=of determiner=the
@gr.4ef9653485965edb22b1c832 sem.native_relation_scope goal=$gr.bb49b63e9e7f910ebc441838 clause=$question property=$property owner=$owner relation=$of slot=subject lexeme=$lex.currency policy=$native_relation.property_of
@gr.596083303747363f58cc224b sem.native_relation_request scope=$gr.4ef9653485965edb22b1c832 nominal=$owner label="Kingdom of Bhutan" origin=explicit
@gr.596083303747363f58cc224b.receipt sem.native_relation_receipt request=$gr.596083303747363f58cc224b status=supported subject="http://www.wikidata.org/entity/Q917" edge=$wikidata5m.20181932
@wikidata5m.20181932 kb.edge subject="http://www.wikidata.org/entity/Q917" predicate="http://www.wikidata.org/prop/direct/P38" object="http://www.wikidata.org/entity/Q201799" source=wikidata5m source_id="edges.csv:20181932"
@gr.e3a52485f3457f9b8802b968 sem.native_relation_evidence request=$gr.596083303747363f58cc224b receipt=$gr.596083303747363f58cc224b.receipt edge=$wikidata5m.20181932
@gr.d6c9a997a305992f1edd0b36 sem.native_relation_assessment scope=$gr.4ef9653485965edb22b1c832 status=supported
@gr.7074adb29520b545c8be1898 plan.goal_obligation goal=$gr.bb49b63e9e7f910ebc441838 turn=$syntax.turn.1 candidate=$gr.25f340d42c6a80be2a1a14a5 clause=$question disposition=open refinement=information_question information_demand=$gr.61ab8a087078bd7eff7161cc relation_scope=$gr.4ef9653485965edb22b1c832 relation_assessment=$gr.d6c9a997a305992f1edd0b36 relation_request=$gr.596083303747363f58cc224b relation_receipt=$gr.596083303747363f58cc224b.receipt relation_evidence=$gr.e3a52485f3457f9b8802b968
@gr.f8c81ba696172bb1331ec329 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.73303e899ac34238c9076879 status=goal_hypotheses obligation=$gr.7074adb29520b545c8be1898
@gr.a49e80a25ea9e7ab6e3efcf6 plan.declarative_read_step obligation=$gr.7074adb29520b545c8be1898 turn=$syntax.turn.1 scope=$gr.4ef9653485965edb22b1c832 assessment=$gr.d6c9a997a305992f1edd0b36 subject="http://www.wikidata.org/entity/Q917" predicate="http://www.wikidata.org/prop/direct/P38" evidence=$gr.e3a52485f3457f9b8802b968 edge=$wikidata5m.20181932 value_demand=$gr.61ab8a087078bd7eff7161cc result_role=candidate_evidence
@gr.64e5c1a8bbaee464555b97d7 plan.goal_refinement obligation=$gr.7074adb29520b545c8be1898 turn=$syntax.turn.1 method=observed_relation_read status=refined step=$gr.a49e80a25ea9e7ab6e3efcf6
@gr.4929861f7458d20984202315 plan.refinement_receipt preservation=$gr.f8c81ba696172bb1331ec329 turn=$syntax.turn.1 status=refined refinement=$gr.64e5c1a8bbaee464555b97d7
@native_lowering.captured_read lower.native_signature method=observed_relation_read operation=project_relation_observations purity=local_projection
@native_lowering.captured_read.subject lower.native_port signature=$native_lowering.captured_read name=subject source_slot=subject kind=string
@native_lowering.captured_read.predicate lower.native_port signature=$native_lowering.captured_read name=predicate source_slot=predicate kind=string
@native_lowering.captured_read.evidence lower.native_port signature=$native_lowering.captured_read name=evidence source_slot=evidence kind=reference
@native_lowering.captured_read.edges lower.native_port signature=$native_lowering.captured_read name=edges source_slot=edge kind=reference
@gr.84903491fecefef9ab49a80f lower.invocation_argument port=$native_lowering.captured_read.subject step=$gr.a49e80a25ea9e7ab6e3efcf6 text="http://www.wikidata.org/entity/Q917"
@gr.9cfbab7bbc95bd13eeef7297 lower.invocation_argument port=$native_lowering.captured_read.evidence step=$gr.a49e80a25ea9e7ab6e3efcf6 reference=$gr.e3a52485f3457f9b8802b968
@gr.48fd93ff79867bbab459e54a lower.observation_destination step=$gr.a49e80a25ea9e7ab6e3efcf6 obligation=$gr.7074adb29520b545c8be1898 turn=$syntax.turn.1 scope=$gr.4ef9653485965edb22b1c832 value_demand=$gr.61ab8a087078bd7eff7161cc result_role=candidate_evidence
@gr.03aed12b69d07cfaf0199d57 lower.invocation_argument port=$native_lowering.captured_read.predicate step=$gr.a49e80a25ea9e7ab6e3efcf6 text="http://www.wikidata.org/prop/direct/P38"
@gr.11f6a0e50b810d35d263f397 lower.invocation_argument port=$native_lowering.captured_read.edges step=$gr.a49e80a25ea9e7ab6e3efcf6 reference=$wikidata5m.20181932
@gr.33fff0c21a01bab9d431d7da lower.local_invocation signature=$native_lowering.captured_read refinement=$gr.64e5c1a8bbaee464555b97d7 obligation=$gr.7074adb29520b545c8be1898 step=$gr.a49e80a25ea9e7ab6e3efcf6 turn=$syntax.turn.1 argument=$gr.03aed12b69d07cfaf0199d57 argument=$gr.11f6a0e50b810d35d263f397 argument=$gr.84903491fecefef9ab49a80f argument=$gr.9cfbab7bbc95bd13eeef7297 destination=$gr.48fd93ff79867bbab459e54a
@gr.7a58bea60a2e261673ac4cf1 lower.refinement_disposition refinement=$gr.64e5c1a8bbaee464555b97d7 obligation=$gr.7074adb29520b545c8be1898 turn=$syntax.turn.1 invocation=$gr.33fff0c21a01bab9d431d7da status=lowered
@gr.1ab227b5d5db611d8831031e lower.lowering_receipt refinement=$gr.4929861f7458d20984202315 turn=$syntax.turn.1 status=lowered disposition=$gr.7a58bea60a2e261673ac4cf1
@gr.a78fb4e3b3da33831584951a exec.observed_relation_value invocation=$gr.33fff0c21a01bab9d431d7da destination=$gr.48fd93ff79867bbab459e54a obligation=$gr.7074adb29520b545c8be1898 turn=$syntax.turn.1 edge=$wikidata5m.20181932 evidence=$gr.e3a52485f3457f9b8802b968 subject="http://www.wikidata.org/entity/Q917" predicate="http://www.wikidata.org/prop/direct/P38" object="http://www.wikidata.org/entity/Q201799" source=wikidata5m source_id="edges.csv:20181932" result_role=candidate_evidence
@gr.451818c1c3f3d7a2dc5380a0 exec.observation_execution_disposition lowering=$gr.7a58bea60a2e261673ac4cf1 obligation=$gr.7074adb29520b545c8be1898 turn=$syntax.turn.1 invocation=$gr.33fff0c21a01bab9d431d7da status=projected result=$gr.a78fb4e3b3da33831584951a
@gr.6a0e8ef77fea0c1ffaf765cb exec.observation_execution_receipt lowering=$gr.1ab227b5d5db611d8831031e turn=$syntax.turn.1 status=projected disposition=$gr.451818c1c3f3d7a2dc5380a0
```

## Result

Render concise English justified by the scoped observations. Retain multiple values and outstanding goals. Use trusted display labels where available. Report no unsupported claim or completed action.
