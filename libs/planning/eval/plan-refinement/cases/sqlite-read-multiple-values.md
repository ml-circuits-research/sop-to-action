# A4 native planning refinement

A3 input identity: {"kind":"sqlite","control":"read-multiple-values","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84","a3Digest":"1c28d51de2f425b6f0e7631f96da568e8a7db864848488f89deb0d4cc75a4ea6"}

Controlled native circuit using observed Wikidata records from the pinned local SQLite pack.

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
```

## Result

Refine open A3 obligations only when the typed input licenses the method. Keep incomplete or ambiguous obligations pending, preserve original dependencies, and grant no authorization to execute or answer.
