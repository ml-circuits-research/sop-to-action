# A4 native planning refinement

A3 input identity: {"kind":"sqlite","control":"unresolved-historical-owner","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84","a3Digest":"eb89ac926563fe3f665aeee88b1febbd56e5d8abfee1e79248b6de73b67f0910"}

Controlled native circuit using observed Wikidata records from the pinned local SQLite pack.

## Request

```sop
@context dialogue.current position=1 speaker=user
@question syntax.clause form=interrogative verb="is" subject=$property complement=$question_word
@question_word syntax.nominal head="What"
@property syntax.nominal dependent="the" head="capital"
@owner syntax.nominal head="it"
@of syntax.relation from=$property to=$owner marker="of"
@syntax.turn.1 turn.syntax_input
@gr.25f340d42c6a80be2a1a14a5 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$context clause=$question form=interrogative observed_verb="is" illocution=unknown
@gr.bb49b63e9e7f910ebc441838 sem.request_goal candidate=$gr.25f340d42c6a80be2a1a14a5 turn=$syntax.turn.1 clause=$question
@gr.73303e899ac34238c9076879 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$of syntax=$owner syntax=$property syntax=$question syntax=$question_word clause=$question goal=$gr.bb49b63e9e7f910ebc441838
@information.what lex.information_form lead="what" site=head site=dependent kind=value
@gr.61ab8a087078bd7eff7161cc sem.information_demand goal=$gr.bb49b63e9e7f910ebc441838 clause=$question scope=matrix port=complement site=head owner=$question_word lexeme=$information.what kind=value status=candidate
@participant.it sem.participant_reference_form head=it surface=it surface=It
@native_relation.property_owner sem.participant_slot_policy slot=property_owner
@gr.25e14f3f2230ea33c4ae18c9 sem.participant_site goal=$gr.bb49b63e9e7f910ebc441838 current=$context clause=$question nominal=$owner slot=property_owner slot_policy=$native_relation.property_owner reference_form=$participant.it relation=$of
@lex.capital relation.lexeme head="capital" predicate="http://www.wikidata.org/prop/direct/P36" namespace="http://www.wikidata.org/entity/" source=wikidata5m
@native_relation.property_of sem.native_relation_policy slot=subject slot=complement marker=of determiner=the
@gr.d7193e9cfeb0f9b13702ff82 sem.native_relation_scope goal=$gr.bb49b63e9e7f910ebc441838 clause=$question property=$property owner=$owner relation=$of slot=subject lexeme=$lex.capital policy=$native_relation.property_of
@gr.74b2e3004bec975e314ea773 sem.native_relation_assessment scope=$gr.d7193e9cfeb0f9b13702ff82 status=open
@gr.9d50120f1609e6704771b0b6 plan.goal_gap goal=$gr.bb49b63e9e7f910ebc441838 reason=participant_reference_open
@gr.9667c53587ff946ab615b02e plan.goal_obligation goal=$gr.bb49b63e9e7f910ebc441838 turn=$syntax.turn.1 candidate=$gr.25f340d42c6a80be2a1a14a5 clause=$question disposition=open refinement=information_question gap=$gr.9d50120f1609e6704771b0b6 information_demand=$gr.61ab8a087078bd7eff7161cc participant_site=$gr.25e14f3f2230ea33c4ae18c9 relation_scope=$gr.d7193e9cfeb0f9b13702ff82 relation_assessment=$gr.74b2e3004bec975e314ea773
@gr.cb8d9b99a7bb2c48015d49f5 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.73303e899ac34238c9076879 status=goal_hypotheses obligation=$gr.9667c53587ff946ab615b02e
```

## Result

Refine open A3 obligations only when the typed input licenses the method. Keep incomplete or ambiguous obligations pending, preserve original dependencies, and grant no authorization to execute or answer.
