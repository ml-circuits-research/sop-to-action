---
id: "syntax_to_plan/fiction-grounding/bare-plural-does-not-invent-count"
stage: "syntax_to_plan"
family: "fiction-grounding"
origin: "eval/stages/fiction-grounding-cases.mjs#syntax_to_plan/fiction-grounding/bare-plural-does-not-invent-count"
variants: [{"name":"Expected output","mode":"pattern","absent":{"goal":["count","size","name_source"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write stories."
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="stories"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=story
```
