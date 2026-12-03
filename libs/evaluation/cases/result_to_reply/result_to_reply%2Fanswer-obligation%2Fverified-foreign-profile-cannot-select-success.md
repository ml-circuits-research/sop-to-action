---
id: "result_to_reply/answer-obligation/verified-foreign-profile-cannot-select-success"
stage: "result_to_reply"
family: "answer-obligation"
origin: "eval/stages/answer-obligation-cases.mjs#result_to_reply/answer-obligation/verified-foreign-profile-cannot-select-success"
inputOrder: ["turn","what","question","referent","answer","relation","form","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","turn.span.6","turn.span.7","surface","obligation","request","receipt.request","region","scope","goal","surface.answer","methodA","step","source","check","receipt.check","projection"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@surface.answer sem.surface_relation_policy action_class=$answer.verbs marker_class=$answer.markers allow_projection=true
```

## Request

```sop
@turn turn.input text="What is mycelium? Answer in one sentence."
@what syntax.nominal head="What"
@question syntax.clause form=interrogative verb="is" complement=$what subject=$referent
@referent syntax.nominal head="mycelium"
@answer syntax.clause form=imperative verb="Answer"
@relation syntax.relation from=$answer to=$form marker="in"
@form syntax.nominal head="sentence" dependent="one"
@turn.span.1 turn.lexical_span turn=$turn source=$what field=head occurrence=1 first=0 last=0 start=0 last_start=0 end=4 text="What"
@turn.span.2 turn.lexical_span turn=$turn source=$question field=verb occurrence=1 first=1 last=1 start=5 last_start=5 end=7 text="is"
@turn.span.3 turn.lexical_span turn=$turn source=$referent field=head occurrence=1 first=2 last=2 start=8 last_start=8 end=16 text="mycelium"
@turn.span.4 turn.lexical_span turn=$turn source=$answer field=verb occurrence=1 first=3 last=3 start=18 last_start=18 end=24 text="Answer"
@turn.span.5 turn.lexical_span turn=$turn source=$relation field=marker occurrence=1 first=4 last=4 start=25 last_start=25 end=27 text="in"
@turn.span.6 turn.lexical_span turn=$turn source=$form field=head occurrence=1 first=6 last=6 start=32 last_start=32 end=40 text="sentence"
@turn.span.7 turn.lexical_span turn=$turn source=$form field=dependent occurrence=1 first=5 last=5 start=28 last_start=28 end=31 text="one"
@surface sem.surface_relation turn=$turn edge=$relation parser_owner=$answer surface_owner=$answer target=$form owner_span=$turn.span.4 marker_span=$turn.span.5 target_span=$turn.span.7 policy=$surface.answer mode=written
@obligation sem.answer_obligation turn=$turn owner=$answer nominal=$form boundary=$turn.span.4 split=18 token="Answer" relation=$relation surface_relation=$surface kind=$answer.kind.sentence policy=$answer.policy span=$turn.span.4 span=$turn.span.5 span=$turn.span.7 span=$turn.span.6
@request tool.request_region turn=$turn owner=$answer boundary=$turn.span.4 split=18 boundary_token="Answer" side=before policy=$answer.region.punctuation tail=$turn.span.4 tail=$turn.span.5 tail=$turn.span.7 tail=$turn.span.6 input=$turn input=$turn.span.4 input=$answer input=$answer.region.punctuation input=$turn.span.5 input=$turn.span.7 input=$turn.span.6
@receipt.request exec.receipt scope=syntax_to_semantics operation=tool.request_region activation=request writes=region
@region tool.request_region_result query=$request turn=$turn owner=$answer boundary=$turn.span.4 status=verified start=0 end=18 text="What is mycelium? "
@scope ground.answer_scope turn=$turn obligation=$obligation kind=$answer.kind.sentence region=$region clause=$question content_span=$turn.span.2 nominal=$form presentation_clause=$answer presentation_relation=$relation
@goal plan.goal source=$question relation=description label="mycelium"
@methodA plan.method operation=lookup limit=3
@step plan.step goal=$goal method=$methodA operation=lookup limit=3 relation=description label="mycelium"
@source tool.result step=$step status=found relation=description label="mycelium" value="It is part of a fungus."
@check tool.verify_answer_projection source=$source profile=$answer.profile.arithmetic mode=exact unit=sentence count=1 input=$source input=$answer.profile.arithmetic
@receipt.check exec.receipt scope=effect_verification operation=tool.verify_answer_projection activation=check writes=projection
@projection tool.answer_projection_result invocation=$check source=$source status=verified value="It is part of a fungus."
```

## Result

### Variant 1

```sop
@render cnl.render input=$turn input=$answer.render_unmet
```
