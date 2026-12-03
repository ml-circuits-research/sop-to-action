---
id: "syntax_to_plan/fiction-grounding/ordinary-sole-object-licenses-ambiguous-clause"
stage: "syntax_to_plan"
family: "fiction-grounding"
origin: "eval/stages/fiction-grounding-cases.mjs#syntax_to_plan/fiction-grounding/ordinary-sole-object-licenses-ambiguous-clause"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Tell a story about rabbits."
@request syntax.clause form=imperative verb="Tell" complement=$object
@object syntax.nominal head="story" dependent="a"
@topic syntax.nominal head="rabbits"
@about syntax.relation marker="about" from=$request to=$topic attachment=ambiguous
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$object artifact=story topic="rabbits" topic_source=$topic
@actor plan.actor_binding goal=$goal domain=burrower actor="The rabbits"
```
