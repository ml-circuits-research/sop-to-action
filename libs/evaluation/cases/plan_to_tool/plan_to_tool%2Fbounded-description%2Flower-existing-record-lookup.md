---
id: "plan_to_tool/bounded-description/lower-existing-record-lookup"
stage: "plan_to_tool"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#plan_to_tool/bounded-description/lower-existing-record-lookup"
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
@method.lookup plan.method operation=lookup limit=8
@step plan.step goal=$goal method=$method.lookup operation=lookup label="Saturn" relation=description limit=8 bound=$bound subject=$subject_binding
```

## Result

### Variant 1

```sop
@lookup tool.lookup input=$step
```
