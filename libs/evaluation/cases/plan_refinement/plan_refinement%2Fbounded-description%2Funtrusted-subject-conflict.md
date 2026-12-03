---
id: "plan_refinement/bounded-description/untrusted-subject-conflict"
stage: "plan_refinement"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#plan_refinement/bounded-description/untrusted-subject-conflict"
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
@competing_subject plan.description_subject goal=$goal source=$subject label="Earth"
@bound plan.output_bound goal=$goal source=$description unit=sentence min=2 max=2
```

## Result

### Variant 1

```sop
# empty
```
