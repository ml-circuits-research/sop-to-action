---
id: "syntax_to_plan/bounded-description/common-label-compound-about"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/common-label-compound-about"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Create a three-sentence description about photosynthesis."
@request syntax.clause form=imperative verb="Create" complement=$description
@description syntax.nominal dependent="a" dependent="three" dependent="sentence" head="description"
@target syntax.relation marker="about" from=$description to=$subject
@subject syntax.nominal head="photosynthesis"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$description artifact=description
@subject_binding plan.description_subject goal=$goal source=$subject label="photosynthesis"
@bound plan.output_bound goal=$goal source=$description unit=sentence min=3 max=3
```
