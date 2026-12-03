---
id: "effect_verification/text-result-projection/opaque-two-word-mismatch"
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
@turn turn.input text="Repeat \"blue fern\". Answer in one word."
@q syntax.clause form=imperative verb="Repeat" complement=$object
@object syntax.nominal head="blue fern"
@answer syntax.clause form=imperative verb="Answer"
@edge syntax.relation from=$answer to=$form marker="in"
@form syntax.nominal head="word" dependent="one"
@content.verb turn.lexical_span turn=$turn source=$q field=verb occurrence=1 first=0 last=0 start=0 end=6 text="Repeat"
@answer.verb turn.lexical_span turn=$turn source=$answer field=verb occurrence=1 first=3 last=3 start=20 end=26 text="Answer"
@obligation sem.answer_obligation turn=$turn owner=$answer nominal=$form relation=$edge boundary=$answer.verb split=20 token="Answer" kind=$answer.kind.word policy=$answer.policy span=$answer.verb
@request tool.request_region turn=$turn owner=$answer boundary=$answer.verb split=20 side=before policy=$answer.region.punctuation input=$turn input=$answer input=$answer.verb input=$answer.region.punctuation
@region tool.request_region_result query=$request turn=$turn owner=$answer boundary=$answer.verb status=verified start=0 end=20 text="Repeat \"blue fern\". "
@scope ground.answer_scope turn=$turn obligation=$obligation kind=$answer.kind.word region=$region clause=$q content_span=$content.verb nominal=$form presentation_clause=$answer presentation_relation=$edge
@goal plan.text_goal source=$turn syntax=$q mode=repeat text="blue fern"
@step plan.text_step goal=$goal mode=repeat text="blue fern"
@source tool.text_result step=$step status=found value="blue fern"
```

## Result

### Variant 1

```sop
@projection tool.answer_projection_result source=$source status=mismatch
```
