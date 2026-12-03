---
id: "plan_refinement/exploration-batch/extraction-goal/8d6260f8"
stage: "plan_refinement"
family: "extraction-goal"
origin: "eval/stages/extract-cases.mjs#plan_refinement/extract-required-content/collects-requirements-from-selected-artifact; intervention removes plan.extract_goal with its dependent input closure"
inputOrder: ["passage","header","action","clause"]
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
@passage session.artifact kind=email turn=1 reply_id="delivered" evidence_id="rendered" required_count=2 text="To: Mira\n\nThe committee met. Please send the agenda. Thanks again."
@header session.required_unit artifact=$passage role=content predicate=preserve argument="example" origin_id="header" origin_turn=1 budget=structural start=0 end=10 text="To: Mira\n\n"
@action session.required_unit artifact=$passage role=content predicate=preserve argument="example" origin_id="action" origin_turn=1 budget=sentence start=29 end=52 text="Please send the agenda."
```

## Request

```sop
@clause syntax.clause form=imperative verb="Shorten"
```

## Checks

### Forbidden

```sop
@unlicensed plan.extract_step
```
