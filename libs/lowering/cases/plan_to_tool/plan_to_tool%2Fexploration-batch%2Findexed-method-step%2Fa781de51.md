---
id: "plan_to_tool/exploration-batch/indexed-method-step/a781de51"
stage: "plan_to_tool"
family: "indexed-method-step"
origin: "eval/stages/bounded-description-cases.mjs#plan_to_tool/bounded-description/lower-existing-record-lookup; intervention removes plan.step with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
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
```

## Checks

### Forbidden

```sop
@unlicensed tool.lookup
```
