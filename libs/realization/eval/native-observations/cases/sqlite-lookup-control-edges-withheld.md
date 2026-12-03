# A7 native observation realization

A6 input identity: {"kind":"sqlite","a6Fixture":"sqlite-lookup-control-edges-withheld.md","a6FixtureDigest":"74c5696d3d7dfd63d8b0ea7161767eff5a0075869903dac8a2f2b5a74b5103ad","a6CircuitDigest":"2bad9e0122d256f79b52048791adc0597c01ca558a9c3bbf2bb8f752e9673ecc","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84"}

Controlled native input uses existing observations from the pinned local SQLite release.

## Request

```sop
@context dialogue.current position=1 speaker=user
@question syntax.clause form=interrogative verb="is" subject=$property complement=$question_word
@question_word syntax.nominal head="What"
@property syntax.nominal dependent="the" head="capital"
@owner syntax.nominal head="Portuguese Republic"
@of syntax.relation from=$property to=$owner marker="of"
@syntax.turn.1 turn.syntax_input
@gr.25f340d42c6a80be2a1a14a5 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$context clause=$question form=interrogative observed_verb="is" illocution=unknown
@gr.bb49b63e9e7f910ebc441838 sem.request_goal candidate=$gr.25f340d42c6a80be2a1a14a5 turn=$syntax.turn.1 clause=$question
@gr.73303e899ac34238c9076879 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$of syntax=$owner syntax=$property syntax=$question syntax=$question_word clause=$question goal=$gr.bb49b63e9e7f910ebc441838
@information.what lex.information_form lead="what" site=head site=dependent kind=value
@gr.61ab8a087078bd7eff7161cc sem.information_demand goal=$gr.bb49b63e9e7f910ebc441838 clause=$question scope=matrix port=complement site=head owner=$question_word lexeme=$information.what kind=value status=candidate
@lex.capital relation.lexeme head="capital" predicate="http://www.wikidata.org/prop/direct/P36" namespace="http://www.wikidata.org/entity/" source=wikidata5m
@native_relation.property_of sem.native_relation_policy slot=subject slot=complement marker=of determiner=the
@gr.d7193e9cfeb0f9b13702ff82 sem.native_relation_scope goal=$gr.bb49b63e9e7f910ebc441838 clause=$question property=$property owner=$owner relation=$of slot=subject lexeme=$lex.capital policy=$native_relation.property_of
@gr.9ee0feaa9224c1bb6e71cf3c sem.native_relation_request scope=$gr.d7193e9cfeb0f9b13702ff82 nominal=$owner label="Portuguese Republic" origin=explicit
@gr.9ee0feaa9224c1bb6e71cf3c.receipt sem.native_relation_receipt request=$gr.9ee0feaa9224c1bb6e71cf3c status=no_edge subject="http://www.wikidata.org/entity/Q45"
@gr.74b2e3004bec975e314ea773 sem.native_relation_assessment scope=$gr.d7193e9cfeb0f9b13702ff82 status=open
@gr.2bf151b6dee59759b2e6d4fa plan.goal_obligation goal=$gr.bb49b63e9e7f910ebc441838 turn=$syntax.turn.1 candidate=$gr.25f340d42c6a80be2a1a14a5 clause=$question disposition=open refinement=information_question information_demand=$gr.61ab8a087078bd7eff7161cc relation_scope=$gr.d7193e9cfeb0f9b13702ff82 relation_assessment=$gr.74b2e3004bec975e314ea773 relation_request=$gr.9ee0feaa9224c1bb6e71cf3c relation_receipt=$gr.9ee0feaa9224c1bb6e71cf3c.receipt
@gr.ace8c4b7428ac88196774990 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.73303e899ac34238c9076879 status=goal_hypotheses obligation=$gr.2bf151b6dee59759b2e6d4fa
@gr.f7abc71ec892d30fcb88d5b3 plan.refinement_blocker obligation=$gr.2bf151b6dee59759b2e6d4fa reason=relation_evidence_open witness=$gr.d7193e9cfeb0f9b13702ff82
@gr.7c6e0a848591b88a1457b6fc plan.goal_refinement obligation=$gr.2bf151b6dee59759b2e6d4fa turn=$syntax.turn.1 method=observed_relation_read status=pending reason=relation_evidence_open blocker=$gr.f7abc71ec892d30fcb88d5b3
@gr.01870fa055f2a22a33410b16 plan.refinement_receipt preservation=$gr.ace8c4b7428ac88196774990 turn=$syntax.turn.1 status=pending refinement=$gr.7c6e0a848591b88a1457b6fc
@gr.8d3f44171799764d2bcda75e lower.refinement_disposition refinement=$gr.7c6e0a848591b88a1457b6fc obligation=$gr.2bf151b6dee59759b2e6d4fa turn=$syntax.turn.1 status=pending reason=relation_evidence_open
@gr.eb5672c5be8ebedc6ec20e9f lower.lowering_receipt refinement=$gr.01870fa055f2a22a33410b16 turn=$syntax.turn.1 status=pending disposition=$gr.8d3f44171799764d2bcda75e
@gr.117d1c8f2a448de7f7d474e9 exec.observation_execution_disposition lowering=$gr.8d3f44171799764d2bcda75e obligation=$gr.2bf151b6dee59759b2e6d4fa turn=$syntax.turn.1 status=pending reason=relation_evidence_open
@gr.415a568c53f544f423505ca1 exec.observation_execution_receipt lowering=$gr.eb5672c5be8ebedc6ec20e9f turn=$syntax.turn.1 status=pending disposition=$gr.117d1c8f2a448de7f7d474e9
```

## Result

Render concise English justified by the scoped observations. Retain multiple values and outstanding goals. Use trusted display labels where available. Report no unsupported claim or completed action.
