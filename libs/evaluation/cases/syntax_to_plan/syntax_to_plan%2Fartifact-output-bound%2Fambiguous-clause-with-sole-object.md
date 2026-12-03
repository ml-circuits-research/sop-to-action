---
id: "syntax_to_plan/artifact-output-bound/ambiguous-clause-with-sole-object"
stage: "syntax_to_plan"
family: "artifact-output-bound"
origin: "eval/stages/output-bound-cases.mjs#syntax_to_plan/artifact-output-bound/ambiguous-clause-with-sole-object"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a story about rabbits in five sentences."
@request syntax.clause form=imperative verb="Write" complement=$artifact
@artifact syntax.nominal head="story" dependent="a"
@about syntax.relation marker="about" from=$artifact to=$topic
@topic syntax.nominal head="rabbits"
@count syntax.relation marker="in" from=$request to=$quantity attachment=ambiguous
@quantity syntax.nominal head="sentences" dependent="five"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$artifact artifact=story topic="rabbits" topic_source=$topic
@bound plan.output_bound goal=$goal source=$quantity unit=sentence min=5 max=5
@actor plan.actor_binding goal=$goal domain=burrower actor="The rabbits"
```
