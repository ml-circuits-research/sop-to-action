---
id: "plan_refinement/bounded-description/inclusive-sentence-range"
stage: "plan_refinement"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#plan_refinement/bounded-description/inclusive-sentence-range"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@request syntax.clause form=imperative verb="Write" complement=$description
@description syntax.nominal dependent="a" dependent="two" dependent="sentence" head="description"
@subject syntax.nominal head="Saturn"
@goal plan.artifact_goal source=$request object=$description artifact=description
@subject_binding plan.description_subject goal=$goal source=$subject label="Saturn"
@bound plan.output_bound goal=$goal source=$description unit=sentence min=1 max=2
```

## Result

### Variant 1

```sop
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Saturn" relation=description limit=8 bound=$bound subject=$subject_binding
```
