# A4 native planning refinement

A3 input identity: {"kind":"sqlite","control":"polar-not-property-value","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84","a3Digest":"cf196f141dea7c2148c56514dca7406565be3f16cfff8d191fa05a315ce74ca0"}

Controlled native circuit using observed Wikidata records from the pinned local SQLite pack.

## Request

```sop
@context dialogue.current position=1 speaker=user
@question syntax.clause form=interrogative auxiliary="Does" verb="exist" subject=$property
@property syntax.nominal dependent="the" head="capital"
@owner syntax.nominal head="Portuguese Republic"
@of syntax.relation from=$property to=$owner marker="of"
@syntax.turn.1 turn.syntax_input
@gr.253d9b0bc9c74f2fc46058cf sem.syntax_goal_candidate turn=$syntax.turn.1 current=$context clause=$question form=interrogative observed_verb="exist" illocution=unknown
@gr.43bd5d8109c43f30e926e1a8 sem.request_goal candidate=$gr.253d9b0bc9c74f2fc46058cf turn=$syntax.turn.1 clause=$question
@gr.66bb7e66a1f80798d18c3cce sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$of syntax=$owner syntax=$property syntax=$question clause=$question goal=$gr.43bd5d8109c43f30e926e1a8
@lex.capital relation.lexeme head="capital" predicate="http://www.wikidata.org/prop/direct/P36" namespace="http://www.wikidata.org/entity/" source=wikidata5m
@native_relation.property_of sem.native_relation_policy slot=subject slot=complement marker=of determiner=the
@gr.dd4f33e6fb9fc35eb810bc12 sem.native_relation_scope goal=$gr.43bd5d8109c43f30e926e1a8 clause=$question property=$property owner=$owner relation=$of slot=subject lexeme=$lex.capital policy=$native_relation.property_of
@gr.bfc71fa3f74aa0fd1ef08f2a sem.native_relation_request scope=$gr.dd4f33e6fb9fc35eb810bc12 nominal=$owner label="Portuguese Republic" origin=explicit
@gr.bfc71fa3f74aa0fd1ef08f2a.receipt sem.native_relation_receipt request=$gr.bfc71fa3f74aa0fd1ef08f2a status=supported subject="http://www.wikidata.org/entity/Q45" edge=$wikidata5m.10925404
@wikidata5m.10925404 kb.edge subject="http://www.wikidata.org/entity/Q45" predicate="http://www.wikidata.org/prop/direct/P36" object="http://www.wikidata.org/entity/Q597" source=wikidata5m source_id="edges.csv:10925404"
@gr.b1ae2a810cba1ec5d39b53c3 sem.native_relation_evidence request=$gr.bfc71fa3f74aa0fd1ef08f2a receipt=$gr.bfc71fa3f74aa0fd1ef08f2a.receipt edge=$wikidata5m.10925404
@gr.d8fd91fa1611a50531aa18fd sem.native_relation_assessment scope=$gr.dd4f33e6fb9fc35eb810bc12 status=supported
@gr.0c79b43264a45f6f0da3bee2 plan.goal_obligation goal=$gr.43bd5d8109c43f30e926e1a8 turn=$syntax.turn.1 candidate=$gr.253d9b0bc9c74f2fc46058cf clause=$question disposition=open refinement=information_question relation_scope=$gr.dd4f33e6fb9fc35eb810bc12 relation_assessment=$gr.d8fd91fa1611a50531aa18fd relation_request=$gr.bfc71fa3f74aa0fd1ef08f2a relation_receipt=$gr.bfc71fa3f74aa0fd1ef08f2a.receipt relation_evidence=$gr.b1ae2a810cba1ec5d39b53c3
@gr.a4a91a772da551c387cf1f60 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.66bb7e66a1f80798d18c3cce status=goal_hypotheses obligation=$gr.0c79b43264a45f6f0da3bee2
```

## Result

Refine open A3 obligations only when the typed input licenses the method. Keep incomplete or ambiguous obligations pending, preserve original dependencies, and grant no authorization to execute or answer.
