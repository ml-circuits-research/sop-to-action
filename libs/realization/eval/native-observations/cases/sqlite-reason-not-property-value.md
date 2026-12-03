# A7 native observation realization

A6 input identity: {"kind":"sqlite","a6Fixture":"sqlite-reason-not-property-value.md","a6FixtureDigest":"3df453eb4bee8e464b4ea70da1987dfec474c7ef01dc4791986ce254471c80ad","a6CircuitDigest":"11a7c4c49b30c2498a8b2536f6e83a0a98b96103b7e9aa8fe0ca4a58f71f875d","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84"}

Controlled native input uses existing observations from the pinned local SQLite release.

## Request

```sop
@context dialogue.current position=1 speaker=user
@question syntax.clause form=interrogative verb="changed" modifier="Why" subject=$property
@property syntax.nominal dependent="the" head="capital"
@owner syntax.nominal head="Portuguese Republic"
@of syntax.relation from=$property to=$owner marker="of"
@syntax.turn.1 turn.syntax_input
@gr.ae3d74da5f098e56149cd0c0 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$context clause=$question form=interrogative observed_verb="changed" illocution=unknown
@gr.3204f1e329358e125c9e9c95 sem.request_goal candidate=$gr.ae3d74da5f098e56149cd0c0 turn=$syntax.turn.1 clause=$question
@gr.e76bfc6f5e6c640c5f7a3c12 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$of syntax=$owner syntax=$property syntax=$question clause=$question goal=$gr.3204f1e329358e125c9e9c95
@information.why lex.information_form lead="why" site=head site=modifier kind=reason
@gr.56edf6e1fc2cf56fb163c14a sem.information_demand goal=$gr.3204f1e329358e125c9e9c95 clause=$question scope=matrix port=modifier site=modifier owner=$question lexeme=$information.why kind=reason status=candidate
@lex.capital relation.lexeme head="capital" predicate="http://www.wikidata.org/prop/direct/P36" namespace="http://www.wikidata.org/entity/" source=wikidata5m
@native_relation.property_of sem.native_relation_policy slot=subject slot=complement marker=of determiner=the
@gr.f1bee765e04a52cac8b35450 sem.native_relation_scope goal=$gr.3204f1e329358e125c9e9c95 clause=$question property=$property owner=$owner relation=$of slot=subject lexeme=$lex.capital policy=$native_relation.property_of
@gr.2a1f2e67ecd9b5a9b46990a1 sem.native_relation_request scope=$gr.f1bee765e04a52cac8b35450 nominal=$owner label="Portuguese Republic" origin=explicit
@gr.2a1f2e67ecd9b5a9b46990a1.receipt sem.native_relation_receipt request=$gr.2a1f2e67ecd9b5a9b46990a1 status=supported subject="http://www.wikidata.org/entity/Q45" edge=$wikidata5m.10925404
@wikidata5m.10925404 kb.edge subject="http://www.wikidata.org/entity/Q45" predicate="http://www.wikidata.org/prop/direct/P36" object="http://www.wikidata.org/entity/Q597" source=wikidata5m source_id="edges.csv:10925404"
@gr.06c79927dc64dfbb8f0eb98a sem.native_relation_evidence request=$gr.2a1f2e67ecd9b5a9b46990a1 receipt=$gr.2a1f2e67ecd9b5a9b46990a1.receipt edge=$wikidata5m.10925404
@gr.dc393748b822117ac3f2ba0f sem.native_relation_assessment scope=$gr.f1bee765e04a52cac8b35450 status=supported
@gr.64d9b38940ceae13f4c7848e plan.goal_obligation goal=$gr.3204f1e329358e125c9e9c95 turn=$syntax.turn.1 candidate=$gr.ae3d74da5f098e56149cd0c0 clause=$question disposition=open refinement=information_question information_demand=$gr.56edf6e1fc2cf56fb163c14a relation_scope=$gr.f1bee765e04a52cac8b35450 relation_assessment=$gr.dc393748b822117ac3f2ba0f relation_request=$gr.2a1f2e67ecd9b5a9b46990a1 relation_receipt=$gr.2a1f2e67ecd9b5a9b46990a1.receipt relation_evidence=$gr.06c79927dc64dfbb8f0eb98a
@gr.49bcbf512fffada277056609 plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.e76bfc6f5e6c640c5f7a3c12 status=goal_hypotheses obligation=$gr.64d9b38940ceae13f4c7848e
@gr.d7d89a8ec132ed96b14187dd plan.refinement_blocker obligation=$gr.64d9b38940ceae13f4c7848e reason=value_demand_missing
@gr.4f382d0fe173bb42ea533b38 plan.goal_refinement obligation=$gr.64d9b38940ceae13f4c7848e turn=$syntax.turn.1 method=observed_relation_read status=pending reason=value_demand_missing blocker=$gr.d7d89a8ec132ed96b14187dd
@gr.ffd746b665e2c128d3897066 plan.refinement_receipt preservation=$gr.49bcbf512fffada277056609 turn=$syntax.turn.1 status=pending refinement=$gr.4f382d0fe173bb42ea533b38
@gr.9051db45589ce7b462232d76 lower.refinement_disposition refinement=$gr.4f382d0fe173bb42ea533b38 obligation=$gr.64d9b38940ceae13f4c7848e turn=$syntax.turn.1 status=pending reason=value_demand_missing
@gr.3904c48292f44d891cc95499 lower.lowering_receipt refinement=$gr.ffd746b665e2c128d3897066 turn=$syntax.turn.1 status=pending disposition=$gr.9051db45589ce7b462232d76
@gr.cef96d03ea5ed1c9c1976cbe exec.observation_execution_disposition lowering=$gr.9051db45589ce7b462232d76 obligation=$gr.64d9b38940ceae13f4c7848e turn=$syntax.turn.1 status=pending reason=value_demand_missing
@gr.f4e10efaec7fda8635b6853d exec.observation_execution_receipt lowering=$gr.3904c48292f44d891cc95499 turn=$syntax.turn.1 status=pending disposition=$gr.cef96d03ea5ed1c9c1976cbe
```

## Result

Render concise English justified by the scoped observations. Retain multiple values and outstanding goals. Use trusted display labels where available. Report no unsupported claim or completed action.
