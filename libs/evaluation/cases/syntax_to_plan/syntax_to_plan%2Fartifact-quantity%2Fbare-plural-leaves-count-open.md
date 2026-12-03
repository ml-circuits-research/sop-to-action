---
id: "syntax_to_plan/artifact-quantity/bare-plural-leaves-count-open"
stage: "syntax_to_plan"
family: "artifact-quantity"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-quantity/bare-plural-leaves-count-open"
variants: [{"name":"Expected output","mode":"pattern","absent":{"goal":["count","topic","topic_source"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write exercises."
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="exercises"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=exercise
```
