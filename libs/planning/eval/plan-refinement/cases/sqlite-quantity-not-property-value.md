# A4 native planning refinement

A3 input identity: {"kind":"sqlite","control":"quantity-not-property-value","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84","a3Digest":"254ce04983383fd85028dccd8f8a32b2c4e4db98d914f0b06595bf79717e8cd6"}

Controlled native circuit using observed Wikidata records from the pinned local SQLite pack.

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
```

## Result

Refine open A3 obligations only when the typed input licenses the method. Keep incomplete or ambiguous obligations pending, preserve original dependencies, and grant no authorization to execute or answer.
