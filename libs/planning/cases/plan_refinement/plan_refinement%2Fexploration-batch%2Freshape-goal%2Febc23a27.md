---
id: "plan_refinement/exploration-batch/reshape-goal/ebc23a27"
stage: "plan_refinement"
family: "reshape-goal"
origin: "eval/stages/reshape-planning-cases.mjs#plan_refinement/reshape-planning/paragraph-count-does-not-constrain-input-lines; intervention removes plan.reshape_goal with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Turn this numbered list into one paragraph: 1. The gate opened.\r\n2. Three visitors entered."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=42 start=44 end=91 text="1. The gate opened.\r\n2. Three visitors entered."
@clause syntax.clause form=imperative verb="Turn" complement=$object
@object syntax.nominal head="list" dependent="this" dependent="numbered"
@layout syntax.relation from=$clause to=$format marker="into"
@format syntax.nominal head="paragraph" dependent="one"
```

## Checks

### Forbidden

```sop
@unlicensed plan.reshape_step
```
