---
id: "effect_verification/exploration-batch/native-text-result/67ab80a5"
stage: "effect_verification"
family: "native-text-result"
origin: "independent contract fixture: projection-requires-eligible-proof; intervention removes tool.text_result with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Repeat \"birch\". Answer in one word."
@q syntax.clause form=imperative verb="Repeat" complement=$object
@object syntax.nominal head="birch"
@answer syntax.clause form=imperative verb="Answer"
@edge syntax.relation from=$answer to=$form marker="in"
@form syntax.nominal head="word" dependent="one"
@content.verb turn.lexical_span turn=$turn source=$q field=verb occurrence=1 first=0 last=0 start=0 end=6 text="Repeat"
@answer.verb turn.lexical_span turn=$turn source=$answer field=verb occurrence=1 first=2 last=2 start=16 end=22 text="Answer"
@obligation sem.answer_obligation turn=$turn owner=$answer nominal=$form relation=$edge boundary=$answer.verb split=16 token="Answer" kind=$answer.kind.word policy=$answer.policy span=$answer.verb
@request tool.request_region turn=$turn owner=$answer boundary=$answer.verb split=16 side=before policy=$answer.region.punctuation input=$turn input=$answer input=$answer.verb input=$answer.region.punctuation
@region tool.request_region_result query=$request turn=$turn owner=$answer boundary=$answer.verb status=verified start=0 end=16 text="Repeat \"birch\". "
@scope ground.answer_scope turn=$turn obligation=$obligation kind=$answer.kind.word region=$region clause=$q content_span=$content.verb nominal=$form presentation_clause=$answer presentation_relation=$edge
@goal plan.text_goal source=$turn syntax=$q mode=repeat text="birch"
@step plan.text_step goal=$goal text="birch" mode=reverse
```

## Checks

### Forbidden

```sop
@unlicensed tool.answer_projection_result
```
