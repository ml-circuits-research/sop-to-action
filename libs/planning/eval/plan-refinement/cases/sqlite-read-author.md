# A4 native planning refinement

A3 input identity: {"kind":"sqlite","control":"read-author","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84","a3Digest":"23bca9f8e9740bde7a35fbe9912cd66b94b3799eb2d6589092bc4a496f2df482"}

Controlled native circuit using observed Wikidata records from the pinned local SQLite pack.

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
```

## Result

Refine open A3 obligations only when the typed input licenses the method. Keep incomplete or ambiguous obligations pending, preserve original dependencies, and grant no authorization to execute or answer.
