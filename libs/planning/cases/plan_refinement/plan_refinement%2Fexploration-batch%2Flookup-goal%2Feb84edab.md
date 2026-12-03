---
id: "plan_refinement/exploration-batch/lookup-goal/eb84edab"
stage: "plan_refinement"
family: "lookup-goal"
origin: "eval/stages/label-cases.mjs#plan_refinement/article-label-refinement/competing-candidates-leave-exact-step-only; intervention removes plan.goal with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@question syntax.clause form=interrogative verb="is" subject=$target complement=$wh
@wh syntax.nominal head="What"
@target syntax.nominal dependent="the" dependent="water" head="cycle"
```

## Checks

### Forbidden

```sop
@unlicensed plan.step
```
