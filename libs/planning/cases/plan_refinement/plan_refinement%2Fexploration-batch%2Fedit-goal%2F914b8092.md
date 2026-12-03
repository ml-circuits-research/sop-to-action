---
id: "plan_refinement/exploration-batch/edit-goal/914b8092"
stage: "plan_refinement"
family: "edit-goal"
origin: "eval/stages/concision-cases.mjs#plan_refinement/concision/requires-eligible-method; intervention removes plan.edit_goal with its dependent input closure"
withoutDefaults: ["edit.concision"]
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Polish this more concise: In order to reach the ferry, leave at dawn. Arrange the manifests in order to meet the filing requirement."
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=24 start=26 end=132 text="In order to reach the ferry, leave at dawn. Arrange the manifests in order to meet the filing requirement."
@directive syntax.clause form=imperative verb="Polish" complement=$target modifier="concise"
@target syntax.nominal head="more" dependent="this"
```

## Checks

### Forbidden

```sop
@unlicensed plan.edit_step
```
