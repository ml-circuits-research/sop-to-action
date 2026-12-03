---
id: "exploration/choose-capital-method/plan_refinement"
stage: "plan_refinement"
family: "input-first"
origin: "Exploration based on plan_refinement/strategy-equivalence/closed-capital-goal"
resultPolicy: "exploration"
expectation: "positive"
---

## Context

```sop
# empty
```

## Request

```sop
@question syntax.clause form=interrogative verb="is"
@goal plan.goal source=$question relation=capital label="Finland"
```

## Checks

### Required

```sop
@bound plan.step goal=$goal relation=capital label="Finland"
```
