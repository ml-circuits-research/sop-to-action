# A7 native observation realization

A6 input identity: {"kind":"sqlite","a6Fixture":"sqlite-tied-historical-owners.md","a6FixtureDigest":"513de43ce2c7714078590995c2d7f98d9abefc59f0183e7bf2249a53744825f9","a6CircuitDigest":"68dbd2031a9f72c5a01b25edd0c544bb146ed6e9513d89216294cc4a64a06d85","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84"}

Controlled native input uses existing observations from the pinned local SQLite release.

## Request

```sop
@context dialogue.current position=2 speaker=user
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
@participant.frame.1 sem.participant_frame key="control.prior" position=1 speaker=user syntax=$participant.frame.1.native.mention syntax=$participant.frame.1.native.first syntax=$participant.frame.1.native.second
@participant.frame.1.native.mention syntax.clause form=imperative verb="compare" complement=$participant.frame.1.native.first complement=$participant.frame.1.native.second
@participant.frame.1.native.first syntax.nominal head="Portuguese Republic"
@participant.frame.1.native.second syntax.nominal head="Costa Rica"
@participant.it sem.participant_reference_form head=it surface=it surface=It
@participant.complement sem.participant_slot_policy slot=complement excluded_verb=am excluded_verb=is excluded_verb=are excluded_verb=was excluded_verb=were excluded_verb=be excluded_verb=been excluded_verb=being excluded_verb=seem excluded_verb=seems excluded_verb=seemed excluded_verb=become excluded_verb=becomes excluded_verb=became
@participant.history.context sem.participant_context_policy source=history form=declarative form=interrogative form=imperative
@participant.recency sem.participant_preference_policy source=history basis=frame_position
@native_relation.property_owner sem.participant_slot_policy slot=property_owner
@gr.25e14f3f2230ea33c4ae18c9 sem.participant_site goal=$gr.bb49b63e9e7f910ebc441838 current=$context clause=$question nominal=$owner slot=property_owner slot_policy=$native_relation.property_owner reference_form=$participant.it relation=$of
@gr.a4cd9978aac65f5b267689e4 sem.participant_option site=$gr.25e14f3f2230ea33c4ae18c9 source=history frame=$participant.frame.1 clause=$participant.frame.1.native.mention nominal=$participant.frame.1.native.first slot=complement slot_policy=$participant.complement context_policy=$participant.history.context
@gr.ce37ff98730688408e96d851 sem.participant_option site=$gr.25e14f3f2230ea33c4ae18c9 source=history frame=$participant.frame.1 clause=$participant.frame.1.native.mention nominal=$participant.frame.1.native.second slot=complement slot_policy=$participant.complement context_policy=$participant.history.context
@gr.a473e9237951f86aa75b1a64 sem.participant_preference option=$gr.a4cd9978aac65f5b267689e4 tier=most_recent_history policy=$participant.recency position=1 latest_frame=$participant.frame.1
@gr.4f9eb343043865e744188715 sem.participant_preference option=$gr.ce37ff98730688408e96d851 tier=most_recent_history policy=$participant.recency position=1 latest_frame=$participant.frame.1
@lex.capital relation.lexeme head="capital" predicate="http://www.wikidata.org/prop/direct/P36" namespace="http://www.wikidata.org/entity/" source=wikidata5m
@native_relation.property_of sem.native_relation_policy slot=subject slot=complement marker=of determiner=the
@gr.d7193e9cfeb0f9b13702ff82 sem.native_relation_scope goal=$gr.bb49b63e9e7f910ebc441838 clause=$question property=$property owner=$owner relation=$of slot=subject lexeme=$lex.capital policy=$native_relation.property_of
@gr.d9df73d2f6be36ab25ef9fd8 sem.native_relation_request scope=$gr.d7193e9cfeb0f9b13702ff82 nominal=$participant.frame.1.native.first label="Portuguese Republic" origin=history option=$gr.a4cd9978aac65f5b267689e4
@gr.03afd9570422b927d53cd05a sem.native_relation_request scope=$gr.d7193e9cfeb0f9b13702ff82 nominal=$participant.frame.1.native.second label="Costa Rica" origin=history option=$gr.ce37ff98730688408e96d851
@gr.d9df73d2f6be36ab25ef9fd8.receipt sem.native_relation_receipt request=$gr.d9df73d2f6be36ab25ef9fd8 status=supported subject="http://www.wikidata.org/entity/Q45" edge=$wikidata5m.10925404
@gr.03afd9570422b927d53cd05a.receipt sem.native_relation_receipt request=$gr.03afd9570422b927d53cd05a status=supported subject="http://www.wikidata.org/entity/Q800" edge=$wikidata5m.19474505
@wikidata5m.10925404 kb.edge subject="http://www.wikidata.org/entity/Q45" predicate="http://www.wikidata.org/prop/direct/P36" object="http://www.wikidata.org/entity/Q597" source=wikidata5m source_id="edges.csv:10925404"
@wikidata5m.19474505 kb.edge subject="http://www.wikidata.org/entity/Q800" predicate="http://www.wikidata.org/prop/direct/P36" object="http://www.wikidata.org/entity/Q3070" source=wikidata5m source_id="edges.csv:19474505"
@gr.14df7803b0cca10968eb13e6 sem.native_relation_evidence request=$gr.d9df73d2f6be36ab25ef9fd8 receipt=$gr.d9df73d2f6be36ab25ef9fd8.receipt edge=$wikidata5m.10925404
@gr.39af36f0da8cba309f7f2f6d sem.native_relation_evidence request=$gr.03afd9570422b927d53cd05a receipt=$gr.03afd9570422b927d53cd05a.receipt edge=$wikidata5m.19474505
@gr.015ee59f2c8c186b8545c110 sem.native_relation_assessment scope=$gr.d7193e9cfeb0f9b13702ff82 status=tied
@gr.9d50120f1609e6704771b0b6 plan.goal_gap goal=$gr.bb49b63e9e7f910ebc441838 reason=participant_reference_open
@gr.0e260ce0d1997a970894c6e2 plan.goal_obligation goal=$gr.bb49b63e9e7f910ebc441838 turn=$syntax.turn.1 candidate=$gr.25f340d42c6a80be2a1a14a5 clause=$question disposition=open refinement=information_question gap=$gr.9d50120f1609e6704771b0b6 information_demand=$gr.61ab8a087078bd7eff7161cc participant_site=$gr.25e14f3f2230ea33c4ae18c9 participant_option=$gr.a4cd9978aac65f5b267689e4 participant_option=$gr.ce37ff98730688408e96d851 participant_preference=$gr.4f9eb343043865e744188715 participant_preference=$gr.a473e9237951f86aa75b1a64 relation_scope=$gr.d7193e9cfeb0f9b13702ff82 relation_assessment=$gr.015ee59f2c8c186b8545c110 relation_request=$gr.03afd9570422b927d53cd05a relation_request=$gr.d9df73d2f6be36ab25ef9fd8 relation_receipt=$gr.03afd9570422b927d53cd05a.receipt relation_receipt=$gr.d9df73d2f6be36ab25ef9fd8.receipt relation_evidence=$gr.14df7803b0cca10968eb13e6 relation_evidence=$gr.39af36f0da8cba309f7f2f6d
@gr.c9af8505ef5b223e17a2f6c0 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.73303e899ac34238c9076879 status=goal_hypotheses obligation=$gr.0e260ce0d1997a970894c6e2
@gr.ea4556f8ffdf1a1387e2ba40 plan.refinement_blocker obligation=$gr.0e260ce0d1997a970894c6e2 reason=relation_owner_tied witness=$gr.015ee59f2c8c186b8545c110 evidence=$gr.14df7803b0cca10968eb13e6 evidence=$gr.39af36f0da8cba309f7f2f6d
@gr.6cba85012014f6ab32dfb067 plan.goal_refinement obligation=$gr.0e260ce0d1997a970894c6e2 turn=$syntax.turn.1 method=observed_relation_read status=pending reason=relation_owner_tied blocker=$gr.ea4556f8ffdf1a1387e2ba40
@gr.b568fb22b42d1d3dc5a8c410 plan.refinement_receipt preservation=$gr.c9af8505ef5b223e17a2f6c0 turn=$syntax.turn.1 status=pending refinement=$gr.6cba85012014f6ab32dfb067
@gr.fac1f8fcd5ff183756f87ad0 lower.refinement_disposition refinement=$gr.6cba85012014f6ab32dfb067 obligation=$gr.0e260ce0d1997a970894c6e2 turn=$syntax.turn.1 status=pending reason=relation_owner_tied
@gr.19e0a4a9fbf655ad5a2b5565 lower.lowering_receipt refinement=$gr.b568fb22b42d1d3dc5a8c410 turn=$syntax.turn.1 status=pending disposition=$gr.fac1f8fcd5ff183756f87ad0
@gr.f085bf513d5fae081692c50d exec.observation_execution_disposition lowering=$gr.fac1f8fcd5ff183756f87ad0 obligation=$gr.0e260ce0d1997a970894c6e2 turn=$syntax.turn.1 status=pending reason=relation_owner_tied
@gr.c6147b7ed196d869b2748350 exec.observation_execution_receipt lowering=$gr.19e0a4a9fbf655ad5a2b5565 turn=$syntax.turn.1 status=pending disposition=$gr.f085bf513d5fae081692c50d
```

## Result

Render concise English justified by the scoped observations. Retain multiple values and outstanding goals. Use trusted display labels where available. Report no unsupported claim or completed action.
