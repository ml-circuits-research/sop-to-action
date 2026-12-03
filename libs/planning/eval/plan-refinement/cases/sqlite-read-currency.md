# A4 native planning refinement

A3 input identity: {"kind":"sqlite","control":"read-currency","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84","a3Digest":"93befe58e90f1120da250da254b9e2b57aad51270e8c27487f0715b3c523b0e0"}

Controlled native circuit using observed Wikidata records from the pinned local SQLite pack.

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
```

## Result

Refine open A3 obligations only when the typed input licenses the method. Keep incomplete or ambiguous obligations pending, preserve original dependencies, and grant no authorization to execute or answer.
