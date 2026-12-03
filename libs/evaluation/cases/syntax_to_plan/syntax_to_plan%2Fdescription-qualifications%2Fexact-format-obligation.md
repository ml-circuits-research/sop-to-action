---
id: "syntax_to_plan/description-qualifications/exact-format-obligation"
stage: "syntax_to_plan"
family: "description-qualifications"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-qualifications/exact-format-obligation"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Describe photosynthesis in two sentences."
@request syntax.clause form=imperative verb="Describe" complement=$subject
@subject syntax.nominal head="photosynthesis"
@format syntax.nominal head="sentences" dependent="two"
@format.link syntax.relation marker="in" from=$subject to=$format
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$subject artifact=description
@bound plan.output_bound goal=$goal source=$format unit=sentence min=2 max=2
@binding plan.description_subject goal=$goal source=$subject label="photosynthesis"
```
