---
id: "effect_verification/text-result-projection/opaque-single-sentence"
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
@turn turn.input text="Repeat \"The fan stopped.\". Answer in one sentence."
@q syntax.clause form=imperative verb="Repeat" complement=$object
@object syntax.nominal head="The fan stopped."
@answer syntax.clause form=imperative verb="Answer"
@edge syntax.relation from=$answer to=$form marker="in"
@form syntax.nominal head="sentence" dependent="one"
@content.verb turn.lexical_span turn=$turn source=$q field=verb occurrence=1 first=0 last=0 start=0 end=6 text="Repeat"
@answer.verb turn.lexical_span turn=$turn source=$answer field=verb occurrence=1 first=4 last=4 start=27 end=33 text="Answer"
@obligation sem.answer_obligation turn=$turn owner=$answer nominal=$form relation=$edge boundary=$answer.verb split=27 token="Answer" kind=$answer.kind.sentence policy=$answer.policy span=$answer.verb
@request tool.request_region turn=$turn owner=$answer boundary=$answer.verb split=27 side=before policy=$answer.region.punctuation input=$turn input=$answer input=$answer.verb input=$answer.region.punctuation
@region tool.request_region_result query=$request turn=$turn owner=$answer boundary=$answer.verb status=verified start=0 end=27 text="Repeat \"The fan stopped.\". "
@scope ground.answer_scope turn=$turn obligation=$obligation kind=$answer.kind.sentence region=$region clause=$q content_span=$content.verb nominal=$form presentation_clause=$answer presentation_relation=$edge
@goal plan.text_goal source=$turn syntax=$q mode=repeat text="The fan stopped."
@step plan.text_step goal=$goal mode=repeat text="The fan stopped."
@source tool.text_result step=$step status=found value="The fan stopped."
```

## Result

### Variant 1

```sop
@projection tool.answer_projection_result source=$source status=verified value="The fan stopped."
```
