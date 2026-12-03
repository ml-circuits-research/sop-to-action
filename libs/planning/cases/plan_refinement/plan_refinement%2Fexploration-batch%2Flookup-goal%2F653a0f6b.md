---
id: "plan_refinement/exploration-batch/lookup-goal/653a0f6b"
stage: "plan_refinement"
family: "lookup-goal"
origin: "eval/fixtures/property-request-transfer/cases.json#capital-direct; source case index 1, user turn 1; intervention removes plan.goal with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Name the capital of Estonia."
@x0 syntax.clause form=imperative verb="Name" complement=$x1
@x1 syntax.nominal dependent="the" head="capital"
@x2 syntax.relation marker="of" from=$x1 to=$x3
@x3 syntax.nominal head="Estonia"
```

## Checks

### Forbidden

```sop
@unlicensed plan.step
```
