---
id: "plan_refinement/bounded-description/missing-bound"
stage: "plan_refinement"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#plan_refinement/bounded-description/missing-bound"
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
```

## Result

### Variant 1

```sop
# empty
```
