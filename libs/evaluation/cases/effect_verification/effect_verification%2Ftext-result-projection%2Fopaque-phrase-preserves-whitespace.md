---
id: "effect_verification/text-result-projection/opaque-phrase-preserves-whitespace"
stage: "effect_verification"
family: "text-result-projection"
origin: "independent contract fixture: text-result-projection"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Repeat \"\t a short phrase \n\". Answer with only the transformed phrase."
@q syntax.clause form=imperative verb="Repeat" complement=$object
@object syntax.nominal head="\t a short phrase \n"
@answer syntax.clause form=imperative verb="Answer"
@edge syntax.relation from=$answer to=$form marker="with"
@form syntax.nominal head="phrase" dependent="only" dependent="the" dependent="transformed"
@content.verb turn.lexical_span turn=$turn source=$q field=verb occurrence=1 first=0 last=0 start=0 end=6 text="Repeat"
@answer.verb turn.lexical_span turn=$turn source=$answer field=verb occurrence=1 first=4 last=4 start=29 end=35 text="Answer"
@obligation sem.answer_obligation turn=$turn owner=$answer nominal=$form relation=$edge boundary=$answer.verb split=29 token="Answer" kind=$answer.kind.phrase policy=$answer.policy span=$answer.verb
@request tool.request_region turn=$turn owner=$answer boundary=$answer.verb split=29 side=before policy=$answer.region.punctuation input=$turn input=$answer input=$answer.verb input=$answer.region.punctuation
@region tool.request_region_result query=$request turn=$turn owner=$answer boundary=$answer.verb status=verified start=0 end=29 text="Repeat \"\t a short phrase \n\". "
@scope ground.answer_scope turn=$turn obligation=$obligation kind=$answer.kind.phrase region=$region clause=$q content_span=$content.verb nominal=$form presentation_clause=$answer presentation_relation=$edge
@goal plan.text_goal source=$turn syntax=$q mode=repeat text="\t a short phrase \n"
@step plan.text_step goal=$goal mode=repeat text="\t a short phrase \n"
@source tool.text_result step=$step status=found value="\t a short phrase \n"
```

## Result

### Variant 1

```sop
@projection tool.answer_projection_result source=$source status=verified value="\t a short phrase \n"
```
