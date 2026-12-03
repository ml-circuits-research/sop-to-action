# A7 native observation realization

A6 input identity: {"kind":"sqlite","a6Fixture":"sqlite-ambiguous-alias.md","a6FixtureDigest":"3d2fafeee4f41b2329e629af70318d15f3cba990cec4292f770d28b302591825","a6CircuitDigest":"ed1bad4a6e44595398c16cda146b439bfe587ef1829847fa9ff0b8f8d538148c","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84"}

Controlled native input uses existing observations from the pinned local SQLite release.

## Request

```sop
@context dialogue.current position=1 speaker=user
@question syntax.clause form=interrogative verb="is" subject=$property complement=$question_word
@question_word syntax.nominal head="What"
@property syntax.nominal dependent="the" head="capital"
@owner syntax.nominal head="France"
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
@gr.e130c719688ebb30218c578d sem.native_relation_request scope=$gr.d7193e9cfeb0f9b13702ff82 nominal=$owner label="France" origin=explicit
@gr.e130c719688ebb30218c578d.receipt sem.native_relation_receipt request=$gr.e130c719688ebb30218c578d status=ambiguous_label
@gr.74b2e3004bec975e314ea773 sem.native_relation_assessment scope=$gr.d7193e9cfeb0f9b13702ff82 status=open
@gr.25a1e8c1df8d597ab2ddd1c5 plan.goal_obligation goal=$gr.bb49b63e9e7f910ebc441838 turn=$syntax.turn.1 candidate=$gr.25f340d42c6a80be2a1a14a5 clause=$question disposition=open refinement=information_question information_demand=$gr.61ab8a087078bd7eff7161cc relation_scope=$gr.d7193e9cfeb0f9b13702ff82 relation_assessment=$gr.74b2e3004bec975e314ea773 relation_request=$gr.e130c719688ebb30218c578d relation_receipt=$gr.e130c719688ebb30218c578d.receipt
@gr.8caaf046c3768c4730a21c03 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.73303e899ac34238c9076879 status=goal_hypotheses obligation=$gr.25a1e8c1df8d597ab2ddd1c5
@gr.1850efb040d30d70528a66bb plan.refinement_blocker obligation=$gr.25a1e8c1df8d597ab2ddd1c5 reason=relation_evidence_open witness=$gr.d7193e9cfeb0f9b13702ff82
@gr.3f5b49233571e2404a5bdffa plan.goal_refinement obligation=$gr.25a1e8c1df8d597ab2ddd1c5 turn=$syntax.turn.1 method=observed_relation_read status=pending reason=relation_evidence_open blocker=$gr.1850efb040d30d70528a66bb
@gr.1f2855e802aaf58e7b380e95 plan.refinement_receipt preservation=$gr.8caaf046c3768c4730a21c03 turn=$syntax.turn.1 status=pending refinement=$gr.3f5b49233571e2404a5bdffa
@gr.26899d2bb94d34ef3b530d59 lower.refinement_disposition refinement=$gr.3f5b49233571e2404a5bdffa obligation=$gr.25a1e8c1df8d597ab2ddd1c5 turn=$syntax.turn.1 status=pending reason=relation_evidence_open
@gr.586ffa9d4465896973eb8a67 lower.lowering_receipt refinement=$gr.1f2855e802aaf58e7b380e95 turn=$syntax.turn.1 status=pending disposition=$gr.26899d2bb94d34ef3b530d59
@gr.0a50da44516e19538cb42cb8 exec.observation_execution_disposition lowering=$gr.26899d2bb94d34ef3b530d59 obligation=$gr.25a1e8c1df8d597ab2ddd1c5 turn=$syntax.turn.1 status=pending reason=relation_evidence_open
@gr.f34c1d98353e42fdfa7608a4 exec.observation_execution_receipt lowering=$gr.586ffa9d4465896973eb8a67 turn=$syntax.turn.1 status=pending disposition=$gr.0a50da44516e19538cb42cb8
```

## Result

Render concise English justified by the scoped observations. Retain multiple values and outstanding goals. Use trusted display labels where available. Report no unsupported claim or completed action.
