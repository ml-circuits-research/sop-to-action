# A5 native observation lowering

A4 input identity: {"kind":"sqlite","a4Fixture":"sqlite-quantity-not-property-value.md","a4FixtureDigest":"212b25b60037060e8bf5537251f4d2a05910a7fa33bdb733361f2791557c4891","a4CircuitDigest":"73c8e26c15d2dec040f98122f99a770b6b215e60e8a744cd6b58fb8c76329112","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84"}

Controlled native input uses existing observations from the pinned local SQLite release.

## Request

```sop
@context dialogue.current position=1 speaker=user
@question syntax.clause form=interrogative verb="exist" modifier="How" modifier="many" subject=$property
@property syntax.nominal dependent="the" head="official language"
@owner syntax.nominal head="Papua New Guinea"
@of syntax.relation from=$property to=$owner marker="of"
@syntax.turn.1 turn.syntax_input
@gr.253d9b0bc9c74f2fc46058cf sem.syntax_goal_candidate turn=$syntax.turn.1 current=$context clause=$question form=interrogative observed_verb="exist" illocution=unknown
@gr.43bd5d8109c43f30e926e1a8 sem.request_goal candidate=$gr.253d9b0bc9c74f2fc46058cf turn=$syntax.turn.1 clause=$question
@gr.66bb7e66a1f80798d18c3cce sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$of syntax=$owner syntax=$property syntax=$question clause=$question goal=$gr.43bd5d8109c43f30e926e1a8
@information.how_many lex.information_form lead="how" tail="many" site=dependent site=modifier kind=quantity
@gr.333cfaf526b53878f1c01795 sem.information_demand goal=$gr.43bd5d8109c43f30e926e1a8 clause=$question scope=matrix port=modifier site=modifier owner=$question lexeme=$information.how_many kind=quantity status=candidate
@lex.official_language relation.lexeme head="official language" predicate="http://www.wikidata.org/prop/direct/P37" namespace="http://www.wikidata.org/entity/" source=wikidata5m
@native_relation.property_of sem.native_relation_policy slot=subject slot=complement marker=of determiner=the
@gr.1dc53eefa70762e6f9c5b896 sem.native_relation_scope goal=$gr.43bd5d8109c43f30e926e1a8 clause=$question property=$property owner=$owner relation=$of slot=subject lexeme=$lex.official_language policy=$native_relation.property_of
@gr.9ae8cb637c9a420c7585efff sem.native_relation_request scope=$gr.1dc53eefa70762e6f9c5b896 nominal=$owner label="Papua New Guinea" origin=explicit
@gr.9ae8cb637c9a420c7585efff.receipt sem.native_relation_receipt request=$gr.9ae8cb637c9a420c7585efff status=supported subject="http://www.wikidata.org/entity/Q691" edge=$wikidata5m.16756316 edge=$wikidata5m.16756346 edge=$wikidata5m.16756315 edge=$wikidata5m.16756372
@wikidata5m.16756316 kb.edge subject="http://www.wikidata.org/entity/Q691" predicate="http://www.wikidata.org/prop/direct/P37" object="http://www.wikidata.org/entity/Q25044405" source=wikidata5m source_id="edges.csv:16756316"
@wikidata5m.16756346 kb.edge subject="http://www.wikidata.org/entity/Q691" predicate="http://www.wikidata.org/prop/direct/P37" object="http://www.wikidata.org/entity/Q33617" source=wikidata5m source_id="edges.csv:16756346"
@wikidata5m.16756315 kb.edge subject="http://www.wikidata.org/entity/Q691" predicate="http://www.wikidata.org/prop/direct/P37" object="http://www.wikidata.org/entity/Q34159" source=wikidata5m source_id="edges.csv:16756315"
@wikidata5m.16756372 kb.edge subject="http://www.wikidata.org/entity/Q691" predicate="http://www.wikidata.org/prop/direct/P37" object="http://www.wikidata.org/entity/Q1860" source=wikidata5m source_id="edges.csv:16756372"
@gr.0f542961424113dbba166299 sem.native_relation_evidence request=$gr.9ae8cb637c9a420c7585efff receipt=$gr.9ae8cb637c9a420c7585efff.receipt edge=$wikidata5m.16756316
@gr.ea59060e9173bc028203d645 sem.native_relation_evidence request=$gr.9ae8cb637c9a420c7585efff receipt=$gr.9ae8cb637c9a420c7585efff.receipt edge=$wikidata5m.16756346
@gr.3b24e02f2abd4ba85775c4a5 sem.native_relation_evidence request=$gr.9ae8cb637c9a420c7585efff receipt=$gr.9ae8cb637c9a420c7585efff.receipt edge=$wikidata5m.16756315
@gr.78b0b5a451e30dbe7e83645c sem.native_relation_evidence request=$gr.9ae8cb637c9a420c7585efff receipt=$gr.9ae8cb637c9a420c7585efff.receipt edge=$wikidata5m.16756372
@gr.5fa8abc2f603294005b89432 sem.native_relation_assessment scope=$gr.1dc53eefa70762e6f9c5b896 status=supported
@gr.16507f9ad943daa449af02c9 plan.goal_obligation goal=$gr.43bd5d8109c43f30e926e1a8 turn=$syntax.turn.1 candidate=$gr.253d9b0bc9c74f2fc46058cf clause=$question disposition=open refinement=information_question information_demand=$gr.333cfaf526b53878f1c01795 relation_scope=$gr.1dc53eefa70762e6f9c5b896 relation_assessment=$gr.5fa8abc2f603294005b89432 relation_request=$gr.9ae8cb637c9a420c7585efff relation_receipt=$gr.9ae8cb637c9a420c7585efff.receipt relation_evidence=$gr.0f542961424113dbba166299 relation_evidence=$gr.3b24e02f2abd4ba85775c4a5 relation_evidence=$gr.78b0b5a451e30dbe7e83645c relation_evidence=$gr.ea59060e9173bc028203d645
@gr.b9e97548e53266119cfa8893 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.66bb7e66a1f80798d18c3cce status=goal_hypotheses obligation=$gr.16507f9ad943daa449af02c9
@gr.0258e59a5e5c80404361c64e plan.refinement_blocker obligation=$gr.16507f9ad943daa449af02c9 reason=value_demand_missing
@gr.b3998b6c91663e65db573630 plan.goal_refinement obligation=$gr.16507f9ad943daa449af02c9 turn=$syntax.turn.1 method=observed_relation_read status=pending reason=value_demand_missing blocker=$gr.0258e59a5e5c80404361c64e
@gr.9eb8322c524a8ed21e6c4811 plan.refinement_receipt preservation=$gr.b9e97548e53266119cfa8893 turn=$syntax.turn.1 status=pending refinement=$gr.b3998b6c91663e65db573630
```

## Result

Preserve the original refinement and pending dispositions. Lower supported observed relation reads to pure local candidate-evidence invocations with exact native witnesses and a scoped destination. The projection creates no executed operation, result value, answer, or authorization.
