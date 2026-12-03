---
id: "plan_refinement/bounded-description/scoped-method-wins"
stage: "plan_refinement"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#plan_refinement/bounded-description/scoped-method-wins"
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
@bound plan.output_bound goal=$goal source=$description unit=sentence min=2 max=2
@method.scoped plan.method operation=lookup relation=description limit=4
```

## Result

### Variant 1

```sop
@step plan.step goal=$goal method=$method.scoped operation=lookup label="Saturn" relation=description limit=4 bound=$bound subject=$subject_binding
```
