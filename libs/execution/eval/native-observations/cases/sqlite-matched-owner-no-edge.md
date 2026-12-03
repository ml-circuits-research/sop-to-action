# A6 native observations

A5 input identity: {"kind":"sqlite","a5Fixture":"sqlite-matched-owner-no-edge.md","a5FixtureDigest":"69287037736a7126ad8024e174e19931dbbd5f418aafa292b3c2e61837263fa5","a5CircuitDigest":"9a18aa0b1ca402634e2af10c61c8c5dc3b571b7ca9510169c161ccb147b4e04d","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84"}

Controlled native input uses existing observations from the pinned local SQLite release.

## Request

```sop
@context dialogue.current position=1 speaker=user
@question syntax.clause form=interrogative verb="is" subject=$property complement=$question_word
@question_word syntax.nominal head="What"
@property syntax.nominal dependent="the" head="capital"
@owner syntax.nominal head="Pride and Prejudice"
@of syntax.relation from=$property to=$owner marker="of"
@syntax.turn.1 turn.syntax_input
@gr.25f340d42c6a80be2a1a14a5 sem.syntax_goal_candidate turn=$syntax.turn.1 current=$context clause=$question form=interrogative observed_verb="is" illocution=unknown
@gr.bb49b63e9e7f910ebc441838 sem.request_goal candidate=$gr.25f340d42c6a80be2a1a14a5 turn=$syntax.turn.1 clause=$question
@gr.73303e899ac34238c9076879 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$of syntax=$owner syntax=$property syntax=$question syntax=$question_word clause=$question goal=$gr.bb49b63e9e7f910ebc441838
@information.what lex.information_form lead="what" site=head site=dependent kind=value
@gr.61ab8a087078bd7eff7161cc sem.information_demand goal=$gr.bb49b63e9e7f910ebc441838 clause=$question scope=matrix port=complement site=head owner=$question_word lexeme=$information.what kind=value status=candidate
@lex.capital relation.lexeme head="capital" predicate="http://www.wikidata.org/prop/direct/P36" namespace="http://www.wikidata.org/entity/" source=wikidata5m
@native_relation.property_of sem.native_relation_policy slot=subject slot=complement marker=of determiner=the
@gr.d7193e9cfeb0f9b13702ff82 sem.native_relation_scope goal=$gr.bb49b63e9e7f910ebc441838 clause=$question property=$property owner=$owner relation=$of slot=subject lexeme=$lex.capital policy=$native_relation.property_of
@gr.af27b1fc10b8fdf3fd426c1f sem.native_relation_request scope=$gr.d7193e9cfeb0f9b13702ff82 nominal=$owner label="Pride and Prejudice" origin=explicit
@gr.af27b1fc10b8fdf3fd426c1f.receipt sem.native_relation_receipt request=$gr.af27b1fc10b8fdf3fd426c1f status=no_edge subject="http://www.wikidata.org/entity/Q170583"
@gr.74b2e3004bec975e314ea773 sem.native_relation_assessment scope=$gr.d7193e9cfeb0f9b13702ff82 status=open
@gr.2d5ca5e07854ec8841bbf4e2 plan.goal_obligation goal=$gr.bb49b63e9e7f910ebc441838 turn=$syntax.turn.1 candidate=$gr.25f340d42c6a80be2a1a14a5 clause=$question disposition=open refinement=information_question information_demand=$gr.61ab8a087078bd7eff7161cc relation_scope=$gr.d7193e9cfeb0f9b13702ff82 relation_assessment=$gr.74b2e3004bec975e314ea773 relation_request=$gr.af27b1fc10b8fdf3fd426c1f relation_receipt=$gr.af27b1fc10b8fdf3fd426c1f.receipt
@gr.c301066b649e57e136cb35ad plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.73303e899ac34238c9076879 status=goal_hypotheses obligation=$gr.2d5ca5e07854ec8841bbf4e2
@gr.799aca5c1fc3d2e31acb4da8 plan.refinement_blocker obligation=$gr.2d5ca5e07854ec8841bbf4e2 reason=relation_evidence_open witness=$gr.d7193e9cfeb0f9b13702ff82
@gr.88b80f410fc64714910a7486 plan.goal_refinement obligation=$gr.2d5ca5e07854ec8841bbf4e2 turn=$syntax.turn.1 method=observed_relation_read status=pending reason=relation_evidence_open blocker=$gr.799aca5c1fc3d2e31acb4da8
@gr.07cc0678f92c0f1e19e120f8 plan.refinement_receipt preservation=$gr.c301066b649e57e136cb35ad turn=$syntax.turn.1 status=pending refinement=$gr.88b80f410fc64714910a7486
@gr.511bfb9aea7f63a1d7012ba8 lower.refinement_disposition refinement=$gr.88b80f410fc64714910a7486 obligation=$gr.2d5ca5e07854ec8841bbf4e2 turn=$syntax.turn.1 status=pending reason=relation_evidence_open
@gr.9be0c25c764d803f98617a15 lower.lowering_receipt refinement=$gr.07cc0678f92c0f1e19e120f8 turn=$syntax.turn.1 status=pending disposition=$gr.511bfb9aea7f63a1d7012ba8
```

## Result

Project the exact originally captured edge values to each local invocation’s candidate-evidence destination. Preserve pending and missing inputs. Report no final answer, external action, or new fact.
