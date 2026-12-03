# A5 native observation lowering

A4 input identity: {"kind":"sqlite","a4Fixture":"sqlite-read-capital.md","a4FixtureDigest":"d9433ad5d766f0cc2b0fe84329d327fdc83862c247b2345d6aa0a0598e955b21","a4CircuitDigest":"3981c916896c8b8c9c3e9845c90a6805614510c28c6330aeec17d6e7aafa4bd4","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84"}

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
@gr.9ee0feaa9224c1bb6e71cf3c.receipt sem.native_relation_receipt request=$gr.9ee0feaa9224c1bb6e71cf3c status=supported subject="http://www.wikidata.org/entity/Q45" edge=$wikidata5m.10925404
@wikidata5m.10925404 kb.edge subject="http://www.wikidata.org/entity/Q45" predicate="http://www.wikidata.org/prop/direct/P36" object="http://www.wikidata.org/entity/Q597" source=wikidata5m source_id="edges.csv:10925404"
@gr.f55325b5ebe954161b82915c sem.native_relation_evidence request=$gr.9ee0feaa9224c1bb6e71cf3c receipt=$gr.9ee0feaa9224c1bb6e71cf3c.receipt edge=$wikidata5m.10925404
@gr.b825bad2098930ebcfc66aee sem.native_relation_assessment scope=$gr.d7193e9cfeb0f9b13702ff82 status=supported
@gr.7794734cfb492791c661e275 plan.goal_obligation goal=$gr.bb49b63e9e7f910ebc441838 turn=$syntax.turn.1 candidate=$gr.25f340d42c6a80be2a1a14a5 clause=$question disposition=open refinement=information_question information_demand=$gr.61ab8a087078bd7eff7161cc relation_scope=$gr.d7193e9cfeb0f9b13702ff82 relation_assessment=$gr.b825bad2098930ebcfc66aee relation_request=$gr.9ee0feaa9224c1bb6e71cf3c relation_receipt=$gr.9ee0feaa9224c1bb6e71cf3c.receipt relation_evidence=$gr.f55325b5ebe954161b82915c
@gr.f2580c74d92f1b9ceca56431 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.73303e899ac34238c9076879 status=goal_hypotheses obligation=$gr.7794734cfb492791c661e275
@gr.ce09feb76cc8e9f5ed61f050 plan.declarative_read_step obligation=$gr.7794734cfb492791c661e275 turn=$syntax.turn.1 scope=$gr.d7193e9cfeb0f9b13702ff82 assessment=$gr.b825bad2098930ebcfc66aee subject="http://www.wikidata.org/entity/Q45" predicate="http://www.wikidata.org/prop/direct/P36" evidence=$gr.f55325b5ebe954161b82915c edge=$wikidata5m.10925404 value_demand=$gr.61ab8a087078bd7eff7161cc result_role=candidate_evidence
@gr.8efee99db2aa56604ddb9787 plan.goal_refinement obligation=$gr.7794734cfb492791c661e275 turn=$syntax.turn.1 method=observed_relation_read status=refined step=$gr.ce09feb76cc8e9f5ed61f050
@gr.35e14ea02282ec0a351f45e4 plan.refinement_receipt preservation=$gr.f2580c74d92f1b9ceca56431 turn=$syntax.turn.1 status=refined refinement=$gr.8efee99db2aa56604ddb9787
```

## Result

Preserve the original refinement and pending dispositions. Lower supported observed relation reads to pure local candidate-evidence invocations with exact native witnesses and a scoped destination. The projection creates no executed operation, result value, answer, or authorization.
