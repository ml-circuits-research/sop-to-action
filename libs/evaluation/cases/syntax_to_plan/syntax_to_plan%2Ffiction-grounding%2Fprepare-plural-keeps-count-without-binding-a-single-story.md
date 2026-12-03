---
id: "syntax_to_plan/fiction-grounding/prepare-plural-keeps-count-without-binding-a-single-story"
stage: "syntax_to_plan"
family: "fiction-grounding"
origin: "eval/stages/fiction-grounding-cases.mjs#syntax_to_plan/fiction-grounding/prepare-plural-keeps-count-without-binding-a-single-story"
variants: [{"name":"Expected output","mode":"pattern","absent":{"goal":["size","name_source"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Prepare two stories about rabbits."
@request syntax.clause form=imperative verb="Prepare" complement=$object
@object syntax.nominal head="stories" dependent="two"
@about syntax.relation marker="about" from=$object to=$topic
@topic syntax.nominal head="rabbits"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=story topic="rabbits" topic_source=$topic count=2
```
