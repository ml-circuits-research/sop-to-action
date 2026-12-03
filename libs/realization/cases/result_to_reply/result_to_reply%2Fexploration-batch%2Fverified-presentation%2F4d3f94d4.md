---
id: "result_to_reply/exploration-batch/verified-presentation/4d3f94d4"
stage: "result_to_reply"
family: "verified-presentation"
origin: "eval/stages/answer-obligation-cases.mjs#result_to_reply/answer-obligation/projected-label-value-keeps-its-native-result; intervention replaces the native success disposition with mismatch"
inputOrder: ["turn","what","content","capital","of","mixed","with","unit","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","turn.span.6","turn.span.7","turn.span.8","turn.span.9","surface","obligation","request","receipt.request","region","slice","receipt.slice","occurrence","goal","scope","surface.answer","methodA","step","source","check","receipt.check","projection"]
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
@surface.answer sem.surface_relation_policy action_class=$answer.verbs marker_class=$answer.markers allow_projection=true
```

## Request

```sop
@turn turn.input text="What is the capital of New Grove? Answer with one word."
@what syntax.nominal head="What"
@content syntax.clause form=interrogative verb="is" subject=$capital complement=$what
@capital syntax.nominal head="capital" dependent="the"
@of syntax.relation from=$capital to=$mixed marker="of"
@mixed syntax.nominal head="New Grove? Answer"
@with syntax.relation from=$content to=$unit marker="with"
@unit syntax.nominal head="word" dependent="one"
@turn.span.1 turn.lexical_span turn=$turn source=$what field=head occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="What"
@turn.span.2 turn.lexical_span turn=$turn source=$content field=verb occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="is"
@turn.span.3 turn.lexical_span turn=$turn source=$capital field=head occurrence=1 first=3 last=3 start=12 last_start=12 end=19 text="capital"
@turn.span.4 turn.lexical_span turn=$turn source=$capital field=dependent occurrence=1 first=2 last=2 start=8 last_start=8 end=11 text="the"
@turn.span.5 turn.lexical_span turn=$turn source=$of field=marker occurrence=1 first=4 last=4 start=20 last_start=20 end=22 text="of"
@turn.span.6 turn.lexical_span turn=$turn source=$mixed field=head occurrence=1 first=5 last=7 start=23 last_start=34 penultimate_end=32 end=40 text="New Grove? Answer"
@turn.span.7 turn.lexical_span turn=$turn source=$with field=marker occurrence=1 first=8 last=8 start=41 last_start=41 end=45 text="with"
@turn.span.8 turn.lexical_span turn=$turn source=$unit field=head occurrence=1 first=10 last=10 start=50 last_start=50 end=54 text="word"
@turn.span.9 turn.lexical_span turn=$turn source=$unit field=dependent occurrence=1 first=9 last=9 start=46 last_start=46 end=49 text="one"
@surface sem.surface_relation turn=$turn edge=$with parser_owner=$content surface_owner=$mixed target=$unit owner_span=$turn.span.6 marker_span=$turn.span.7 target_span=$turn.span.9 policy=$surface.answer mode=projected root=$content path=$capital path=$content path=$mixed path=$what edge_path=$of
@obligation sem.answer_obligation turn=$turn owner=$mixed nominal=$unit boundary=$turn.span.6 split=34 token="Answer" relation=$with surface_relation=$surface kind=$answer.kind.word policy=$answer.policy span=$turn.span.6 span=$turn.span.7 span=$turn.span.9 span=$turn.span.8
@request tool.request_region turn=$turn owner=$mixed boundary=$turn.span.6 split=34 boundary_token="Answer" side=before policy=$answer.region.punctuation tail=$turn.span.6 tail=$turn.span.7 tail=$turn.span.9 tail=$turn.span.8 input=$turn input=$turn.span.6 input=$mixed input=$answer.region.punctuation input=$turn.span.7 input=$turn.span.9 input=$turn.span.8
@receipt.request exec.receipt scope=syntax_to_semantics operation=tool.request_region activation=request writes=region
@region tool.request_region_result query=$request turn=$turn owner=$mixed boundary=$turn.span.6 status=verified start=0 end=34 text="What is the capital of New Grove? "
@slice tool.project_surface_occurrence turn=$turn owner=$mixed span=$turn.span.6 region_query=$request input=$turn input=$turn.span.6 input=$mixed input=$answer.region.punctuation input=$turn.span.7 input=$turn.span.9 input=$turn.span.8 input=$request
@receipt.slice exec.receipt scope=syntax_to_semantics operation=tool.project_surface_occurrence activation=slice writes=occurrence
@occurrence tool.surface_occurrence_result query=$slice turn=$turn owner=$mixed span=$turn.span.6 region_query=$request status=verified start=23 end=32 text="New Grove" gap="? "
@goal plan.goal source=$content property_source=$of relation=capital label="New Grove" surface_occurrence=$occurrence
@scope ground.answer_scope turn=$turn obligation=$obligation kind=$answer.kind.word region=$region clause=$content content_span=$turn.span.2 nominal=$unit presentation_relation=$with mixed=$mixed surface_relation=$surface
@methodA plan.method operation=graph_lookup relation=capital predicate="urn:capital" subject_namespace="urn:entity:" limit=3
@step plan.step goal=$goal method=$methodA operation=graph_lookup limit=3 relation=capital label="New Grove" predicate="urn:capital" subject_namespace="urn:entity:"
@source tool.result step=$step status=found relation=capital label="New Grove" value="Larksfell"
@check tool.verify_answer_projection source=$source profile=$answer.profile.lookup mode=exact unit=word count=1 input=$source input=$answer.profile.lookup
@receipt.check exec.receipt scope=effect_verification operation=tool.verify_answer_projection activation=check writes=projection
@projection tool.answer_projection_result invocation=$check source=$source status=mismatch value="Larksfell"
```

## Checks

### Forbidden

```sop
@unlicensed cnl.render input=$projection input=$answer.render_value
```
