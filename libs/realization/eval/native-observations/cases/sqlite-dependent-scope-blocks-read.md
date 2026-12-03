# A7 native observation realization

A6 input identity: {"kind":"sqlite","a6Fixture":"sqlite-dependent-scope-blocks-read.md","a6FixtureDigest":"af8956670d44583137cb9263f03f28f6ee5a8b3addbb8e975c867fd1d2600e77","a6CircuitDigest":"9161e2f6eb0863e44b2062f789380983ae005d2b842b83d27a9faf49af10c258","sqliteDigest":"1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84"}

Controlled native input uses existing observations from the pinned local SQLite release.

## Request

```sop
@context dialogue.current position=1 speaker=user
@question syntax.clause form=interrogative verb="is" subject=$property complement=$question_word
@question_word syntax.nominal head="What"
@property syntax.nominal dependent="the" head="capital"
@owner syntax.nominal head="Portuguese Republic"
@of syntax.relation from=$property to=$owner marker="of"
@conditional syntax.clause form=declarative verb="close" subject=$trigger
@trigger syntax.nominal head="markets"
@if syntax.relation from=$question to=$conditional marker="if"
@syntax.turn.1 turn.syntax_input
@gr.951188e909da890eb5f6576a sem.syntax_goal_candidate turn=$syntax.turn.1 current=$context clause=$question form=interrogative observed_verb="is" illocution=unknown unresolved_clause=$conditional dependent_relation=$if
@gr.07a9a4bba1bf027befe32fc6 sem.request_goal candidate=$gr.951188e909da890eb5f6576a turn=$syntax.turn.1 clause=$question
@gr.8332f65252f35307ff8db846 sem.interpretation_outcome turn=$syntax.turn.1 status=goal_hypotheses syntax=$conditional syntax=$if syntax=$of syntax=$owner syntax=$property syntax=$question syntax=$question_word syntax=$trigger clause=$conditional clause=$question goal=$gr.07a9a4bba1bf027befe32fc6
@information.what lex.information_form lead="what" site=head site=dependent kind=value
@gr.dd5ad32839e94727c05b8338 sem.information_demand goal=$gr.07a9a4bba1bf027befe32fc6 clause=$question scope=matrix port=complement site=head owner=$question_word lexeme=$information.what kind=value status=candidate
@lex.capital relation.lexeme head="capital" predicate="http://www.wikidata.org/prop/direct/P36" namespace="http://www.wikidata.org/entity/" source=wikidata5m
@native_relation.property_of sem.native_relation_policy slot=subject slot=complement marker=of determiner=the
@gr.3d6c1c2062fd67a04d6d85d8 sem.native_relation_scope goal=$gr.07a9a4bba1bf027befe32fc6 clause=$question property=$property owner=$owner relation=$of slot=subject lexeme=$lex.capital policy=$native_relation.property_of
@gr.650205ee4a7471d2656eb9a0 sem.native_relation_request scope=$gr.3d6c1c2062fd67a04d6d85d8 nominal=$owner label="Portuguese Republic" origin=explicit
@gr.650205ee4a7471d2656eb9a0.receipt sem.native_relation_receipt request=$gr.650205ee4a7471d2656eb9a0 status=supported subject="http://www.wikidata.org/entity/Q45" edge=$wikidata5m.10925404
@wikidata5m.10925404 kb.edge subject="http://www.wikidata.org/entity/Q45" predicate="http://www.wikidata.org/prop/direct/P36" object="http://www.wikidata.org/entity/Q597" source=wikidata5m source_id="edges.csv:10925404"
@gr.082902c3b5df3abcd9b5b58e sem.native_relation_evidence request=$gr.650205ee4a7471d2656eb9a0 receipt=$gr.650205ee4a7471d2656eb9a0.receipt edge=$wikidata5m.10925404
@gr.0577933d1f7bede320e4fc82 sem.native_relation_assessment scope=$gr.3d6c1c2062fd67a04d6d85d8 status=supported
@gr.f34abb5d34572b7ad1fb1992 plan.goal_gap goal=$gr.07a9a4bba1bf027befe32fc6 reason=dependent_scope_open
@gr.cc4feea8d4b3358c46782e1e plan.goal_obligation goal=$gr.07a9a4bba1bf027befe32fc6 turn=$syntax.turn.1 candidate=$gr.951188e909da890eb5f6576a clause=$question disposition=open refinement=information_question gap=$gr.f34abb5d34572b7ad1fb1992 dependent_relation=$if information_demand=$gr.dd5ad32839e94727c05b8338 relation_scope=$gr.3d6c1c2062fd67a04d6d85d8 relation_assessment=$gr.0577933d1f7bede320e4fc82 relation_request=$gr.650205ee4a7471d2656eb9a0 relation_receipt=$gr.650205ee4a7471d2656eb9a0.receipt relation_evidence=$gr.082902c3b5df3abcd9b5b58e
@gr.76b0b4f8f85d81cddbb01f5a plan.goal_preservation turn=$syntax.turn.1 outcome=$gr.8332f65252f35307ff8db846 status=goal_hypotheses obligation=$gr.cc4feea8d4b3358c46782e1e
@gr.9ba9b7b31594451988e72bd0 plan.refinement_blocker obligation=$gr.cc4feea8d4b3358c46782e1e reason=dependent_scope_open witness=$if
@gr.5f5ac13b98c957b9490a6144 plan.goal_refinement obligation=$gr.cc4feea8d4b3358c46782e1e turn=$syntax.turn.1 method=observed_relation_read status=pending reason=dependent_scope_open blocker=$gr.9ba9b7b31594451988e72bd0
@gr.45ab6365d3471d8b2fe7123e plan.refinement_receipt preservation=$gr.76b0b4f8f85d81cddbb01f5a turn=$syntax.turn.1 status=pending refinement=$gr.5f5ac13b98c957b9490a6144
@gr.813d549c310c11fef41b4ea5 lower.refinement_disposition refinement=$gr.5f5ac13b98c957b9490a6144 obligation=$gr.cc4feea8d4b3358c46782e1e turn=$syntax.turn.1 status=pending reason=dependent_scope_open
@gr.0b466249abeda37a5312c38a lower.lowering_receipt refinement=$gr.45ab6365d3471d8b2fe7123e turn=$syntax.turn.1 status=pending disposition=$gr.813d549c310c11fef41b4ea5
@gr.a39f5e897fb51652dadad866 exec.observation_execution_disposition lowering=$gr.813d549c310c11fef41b4ea5 obligation=$gr.cc4feea8d4b3358c46782e1e turn=$syntax.turn.1 status=pending reason=dependent_scope_open
@gr.25aaf801b699be98ddbc0caa exec.observation_execution_receipt lowering=$gr.0b466249abeda37a5312c38a turn=$syntax.turn.1 status=pending disposition=$gr.a39f5e897fb51652dadad866
```

## Result

Render concise English justified by the scoped observations. Retain multiple values and outstanding goals. Use trusted display labels where available. Report no unsupported claim or completed action.
