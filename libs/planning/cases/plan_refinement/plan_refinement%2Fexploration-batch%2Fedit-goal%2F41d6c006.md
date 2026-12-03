---
id: "plan_refinement/exploration-batch/edit-goal/41d6c006"
stage: "plan_refinement"
family: "edit-goal"
origin: "eval/fixtures/register-edit/cases.json#expand-possessive; source case index 3, user turn 1; intervention removes plan.edit_goal with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Expand the contractions in the following text:\nI didn't borrow Amira's notebook, but I've seen it."
@clause syntax.clause form=imperative verb="Expand"
@passage turn.passage turn=$turn boundary="nlu.envelope.edit" directive_end=45 start=47 end=98 text="I didn't borrow Amira's notebook, but I've seen it."
```

## Checks

### Forbidden

```sop
@unlicensed plan.edit_step
```
