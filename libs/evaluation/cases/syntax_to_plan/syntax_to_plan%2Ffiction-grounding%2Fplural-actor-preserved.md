---
id: "syntax_to_plan/fiction-grounding/plural-actor-preserved"
stage: "syntax_to_plan"
family: "fiction-grounding"
origin: "eval/stages/fiction-grounding-cases.mjs#syntax_to_plan/fiction-grounding/plural-actor-preserved"
variants: [{"name":"Expected output","mode":"pattern","absent":{"actor":["role"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Tell me a short story about rabbits."
@request syntax.clause form=imperative verb="Tell" complement=$listener complement=$object
@listener syntax.nominal head="me"
@object syntax.nominal head="story" dependent="a" dependent="short"
@about syntax.relation marker="about" from=$object to=$topic
@topic syntax.nominal head="rabbits"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=story topic="rabbits" topic_source=$topic count=1 size=brief
@actor plan.actor_binding goal=$goal domain=burrower actor="The rabbits"
```
