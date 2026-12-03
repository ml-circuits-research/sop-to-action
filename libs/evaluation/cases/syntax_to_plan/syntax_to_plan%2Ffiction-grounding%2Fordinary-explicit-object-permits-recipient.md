---
id: "syntax_to_plan/fiction-grounding/ordinary-explicit-object-permits-recipient"
stage: "syntax_to_plan"
family: "fiction-grounding"
origin: "eval/stages/fiction-grounding-cases.mjs#syntax_to_plan/fiction-grounding/ordinary-explicit-object-permits-recipient"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Tell me a story about rabbits."
@request syntax.clause form=imperative verb="Tell" complement=$listener complement=$object
@listener syntax.nominal head="me"
@object syntax.nominal head="story" dependent="a"
@topic syntax.nominal head="rabbits"
@about syntax.relation marker="about" from=$object to=$topic
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=story topic="rabbits" topic_source=$topic
@actor plan.actor_binding goal=$goal domain=burrower actor="The rabbits"
```
