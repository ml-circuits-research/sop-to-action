# A4 native planning refinement

A3 input identity: {"kind":"sqlite","control":"mixed-independent-goals","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84","a3Digest":"d6690e178d9ff6184765f6c1686e04911d88110926381ec3f17c1c10a1901d6c"}

Controlled native circuit using observed Wikidata records from the pinned local SQLite pack.

## Request

```sop
@context dialogue.current position=1 speaker=user
@question syntax.clause form=interrogative verb="is" subject=$property complement=$question_word
@question_word syntax.nominal head="What"
@property syntax.nominal dependent="the" head="capital"
@owner syntax.nominal head="Portuguese Republic"
@of syntax.relation from=$property to=$owner marker="of"
@unrelated syntax.clause form=imperative verb="Record" complement=$artifact
@artifact syntax.nominal head="notes"
@syntax.turn.1 turn.syntax_input
@gr.a62667b94b8b9898383e13e1 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$context clause=$question form=interrogative observed_verb="is" illocution=unknown
@gr.fb7c05ba22ad6a1228c204c5 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$context clause=$unrelated form=imperative observed_verb="Record" illocution=unknown
@gr.3a4e193486b9a8d001ef77ce sem.request_goal candidate=$gr.fb7c05ba22ad6a1228c204c5 turn=$syntax.turn.1 clause=$unrelated
@gr.a03611a19ecac50332d0a6f7 sem.request_goal candidate=$gr.a62667b94b8b9898383e13e1 turn=$syntax.turn.1 clause=$question
@gr.d81f5c524d80fe01eba66410 sem.syntax_goal_group turn=$syntax.turn.1 status=relationship_unresolved goal=$gr.3a4e193486b9a8d001ef77ce goal=$gr.a03611a19ecac50332d0a6f7
@gr.fa8b4846efd2e149b624104f sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$artifact syntax=$of syntax=$owner syntax=$property syntax=$question syntax=$question_word syntax=$unrelated clause=$question clause=$unrelated goal=$gr.3a4e193486b9a8d001ef77ce goal=$gr.a03611a19ecac50332d0a6f7 goal_group=$gr.d81f5c524d80fe01eba66410
@information.what lex.information_form lead="what" site=head site=dependent kind=value
@gr.c21c3ee4137562e0706cc2b7 sem.information_demand goal=$gr.a03611a19ecac50332d0a6f7 clause=$question scope=matrix port=complement site=head owner=$question_word lexeme=$information.what kind=value status=candidate
@lex.capital relation.lexeme head="capital" predicate="http://www.wikidata.org/prop/direct/P36" namespace="http://www.wikidata.org/entity/" source=wikidata5m
@native_relation.property_of sem.native_relation_policy slot=subject slot=complement marker=of determiner=the
@gr.c97765ffc91feeff4600c850 sem.native_relation_scope goal=$gr.a03611a19ecac50332d0a6f7 clause=$question property=$property owner=$owner relation=$of slot=subject lexeme=$lex.capital policy=$native_relation.property_of
@gr.11ff79f4226814e2a84bb784 sem.native_relation_request scope=$gr.c97765ffc91feeff4600c850 nominal=$owner label="Portuguese Republic" origin=explicit
@gr.11ff79f4226814e2a84bb784.receipt sem.native_relation_receipt request=$gr.11ff79f4226814e2a84bb784 status=supported subject="http://www.wikidata.org/entity/Q45" edge=$wikidata5m.10925404
@wikidata5m.10925404 kb.edge subject="http://www.wikidata.org/entity/Q45" predicate="http://www.wikidata.org/prop/direct/P36" object="http://www.wikidata.org/entity/Q597" source=wikidata5m source_id="edges.csv:10925404"
@gr.8d774f6950b150d0111469a1 sem.native_relation_evidence request=$gr.11ff79f4226814e2a84bb784 receipt=$gr.11ff79f4226814e2a84bb784.receipt edge=$wikidata5m.10925404
@gr.b72f217899beedc410c0f391 sem.native_relation_assessment scope=$gr.c97765ffc91feeff4600c850 status=supported
@gr.c8b3e56efd5a6e9bd4015122 plan.goal_obligation goal=$gr.3a4e193486b9a8d001ef77ce turn=$syntax.turn.1 candidate=$gr.fb7c05ba22ad6a1228c204c5 clause=$unrelated disposition=open refinement=requested_action
@gr.8a5951f9abd789adc5b8e082 plan.goal_obligation goal=$gr.a03611a19ecac50332d0a6f7 turn=$syntax.turn.1 candidate=$gr.a62667b94b8b9898383e13e1 clause=$question disposition=open refinement=information_question information_demand=$gr.c21c3ee4137562e0706cc2b7 relation_scope=$gr.c97765ffc91feeff4600c850 relation_assessment=$gr.b72f217899beedc410c0f391 relation_request=$gr.11ff79f4226814e2a84bb784 relation_receipt=$gr.11ff79f4226814e2a84bb784.receipt relation_evidence=$gr.8d774f6950b150d0111469a1
@gr.1e89c7ad9c27bb98bc4eacd5 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.fa8b4846efd2e149b624104f status=goal_hypotheses goal_group=$gr.d81f5c524d80fe01eba66410 obligation=$gr.8a5951f9abd789adc5b8e082 obligation=$gr.c8b3e56efd5a6e9bd4015122
```

## Result

Refine open A3 obligations only when the typed input licenses the method. Keep incomplete or ambiguous obligations pending, preserve original dependencies, and grant no authorization to execute or answer.
