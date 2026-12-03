---
id: "effect_verification/projection-requires-eligible-proof/bound-lookup-step-not-in-projection-capability"
stage: "effect_verification"
family: "projection-requires-eligible-proof"
origin: "independent contract fixture: projection-requires-eligible-proof"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is Alder Harbor? Answer in one sentence."
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="Alder Harbor"
@answer syntax.clause form=imperative verb="Answer"
@edge syntax.relation from=$answer to=$form marker="in"
@form syntax.nominal head="sentence" dependent="one"
@content.verb turn.lexical_span turn=$turn source=$q field=verb occurrence=1 first=1 last=1 start=5 end=7 text="is"
@answer.verb turn.lexical_span turn=$turn source=$answer field=verb occurrence=1 first=4 last=4 start=22 end=28 text="Answer"
@obligation sem.answer_obligation turn=$turn owner=$answer nominal=$form relation=$edge boundary=$answer.verb split=22 token="Answer" kind=$answer.kind.sentence policy=$answer.policy span=$answer.verb
@request tool.request_region turn=$turn owner=$answer boundary=$answer.verb split=22 side=before policy=$answer.region.punctuation input=$turn input=$answer input=$answer.verb input=$answer.region.punctuation
@region tool.request_region_result query=$request turn=$turn owner=$answer boundary=$answer.verb status=verified start=0 end=22 text="What is Alder Harbor? "
@scope ground.answer_scope turn=$turn obligation=$obligation kind=$answer.kind.sentence region=$region clause=$q content_span=$content.verb nominal=$form presentation_clause=$answer presentation_relation=$edge
@goal plan.goal source=$q relation=description label="Alder Harbor"
@method plan.method operation=lookup limit=3
@step plan.step goal=$goal method=$method operation=lookup limit=3 relation=description label="Alder Harbor" bound=$bound
@source tool.result step=$step status=found relation=description label="Alder Harbor" value="Alder Harbor lies in a sheltered bay."
@artifact.goal plan.artifact_goal source=$q object=$subject artifact=description
@bound plan.output_bound goal=$artifact.goal source=$subject unit=sentence min=1 max=1
```

## Result

### Variant 1

```sop
# empty
```
