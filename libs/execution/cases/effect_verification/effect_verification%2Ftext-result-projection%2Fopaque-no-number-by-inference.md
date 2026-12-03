---
id: "effect_verification/text-result-projection/opaque-no-number-by-inference"
stage: "effect_verification"
family: "text-result-projection"
origin: "independent contract fixture: text-result-projection"
variants: [{"name":"Expected output","mode":"pattern","absent":{"projection":["value"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Repeat \"two\". Answer with one number."
@q syntax.clause form=imperative verb="Repeat" complement=$object
@object syntax.nominal head="two"
@answer syntax.clause form=imperative verb="Answer"
@edge syntax.relation from=$answer to=$form marker="with"
@form syntax.nominal head="number" dependent="one"
@content.verb turn.lexical_span turn=$turn source=$q field=verb occurrence=1 first=0 last=0 start=0 end=6 text="Repeat"
@answer.verb turn.lexical_span turn=$turn source=$answer field=verb occurrence=1 first=2 last=2 start=14 end=20 text="Answer"
@obligation sem.answer_obligation turn=$turn owner=$answer nominal=$form relation=$edge boundary=$answer.verb split=14 token="Answer" kind=$answer.kind.number policy=$answer.policy span=$answer.verb
@request tool.request_region turn=$turn owner=$answer boundary=$answer.verb split=14 side=before policy=$answer.region.punctuation input=$turn input=$answer input=$answer.verb input=$answer.region.punctuation
@region tool.request_region_result query=$request turn=$turn owner=$answer boundary=$answer.verb status=verified start=0 end=14 text="Repeat \"two\". "
@scope ground.answer_scope turn=$turn obligation=$obligation kind=$answer.kind.number region=$region clause=$q content_span=$content.verb nominal=$form presentation_clause=$answer presentation_relation=$edge
@goal plan.text_goal source=$turn syntax=$q mode=repeat text="two"
@step plan.text_step goal=$goal mode=repeat text="two"
@source tool.text_result step=$step status=found value="two"
```

## Result

### Variant 1

```sop
@projection tool.answer_projection_result source=$source status=mismatch
```
