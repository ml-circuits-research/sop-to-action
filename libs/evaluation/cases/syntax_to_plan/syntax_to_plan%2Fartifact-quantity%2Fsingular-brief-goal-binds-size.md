---
id: "syntax_to_plan/artifact-quantity/singular-brief-goal-binds-size"
stage: "syntax_to_plan"
family: "artifact-quantity"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-quantity/singular-brief-goal-binds-size"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write a short story."
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="story" dependent="a" dependent="short"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=story count=1 size=brief
@actor plan.actor_binding goal=$goal domain=traveller actor="The traveler"
```
