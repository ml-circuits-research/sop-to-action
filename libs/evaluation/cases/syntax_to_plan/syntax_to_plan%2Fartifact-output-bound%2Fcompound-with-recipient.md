---
id: "syntax_to_plan/artifact-output-bound/compound-with-recipient"
stage: "syntax_to_plan"
family: "artifact-output-bound"
origin: "eval/stages/output-bound-cases.mjs#syntax_to_plan/artifact-output-bound/compound-with-recipient"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Tell me a five-sentence story about rabbits."
@request syntax.clause form=imperative verb="Tell" complement=$listener complement=$artifact
@listener syntax.nominal head="me"
@artifact syntax.nominal head="story" dependent="a" dependent="five" dependent="sentence"
@about syntax.relation marker="about" from=$artifact to=$topic
@topic syntax.nominal head="rabbits"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$artifact artifact=story topic="rabbits" topic_source=$topic
@bound plan.output_bound goal=$goal source=$artifact unit=sentence min=5 max=5
@actor plan.actor_binding goal=$goal domain=burrower actor="The rabbits"
```
