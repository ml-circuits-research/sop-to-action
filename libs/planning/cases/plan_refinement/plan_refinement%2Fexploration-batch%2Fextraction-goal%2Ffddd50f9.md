---
id: "plan_refinement/exploration-batch/extraction-goal/fddd50f9"
stage: "plan_refinement"
family: "extraction-goal"
origin: "eval/stages/extract-cases.mjs#plan_refinement/extract-method-selection/default-budget; intervention removes plan.extract_goal with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Summarize"
@turn.input turn.input text="Summarize the passage.\n\nBoxes are stacked. River sensors record nitrate levels. The florist delivered roses. River nitrate levels fell. Paint dried."
@passage turn.passage turn=$turn.input boundary="paragraph" directive_end=22 start=24 end=148 text="Boxes are stacked. River sensors record nitrate levels. The florist delivered roses. River nitrate levels fell. Paint dried."
```

## Checks

### Forbidden

```sop
@unlicensed plan.extract_step
```
