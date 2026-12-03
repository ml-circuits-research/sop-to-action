---
id: "syntax_to_plan/description-boundaries/tell-a-story-is-not-tell-me-about"
stage: "syntax_to_plan"
family: "description-boundaries"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-boundaries/tell-a-story-is-not-tell-me-about"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Tell a story about a rhino."
@request syntax.clause form=imperative verb="Tell" complement=$subject
@subject syntax.nominal head="story" dependent="a"
@character syntax.nominal head="rhino" dependent="a"
@about syntax.relation marker="about" from=$subject to=$character
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$subject artifact=story topic="a rhino" topic_source=$character
@role_probe ground.path_result status=path_missing
```
