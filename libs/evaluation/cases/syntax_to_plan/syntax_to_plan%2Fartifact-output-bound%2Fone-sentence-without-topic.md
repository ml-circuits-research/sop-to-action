---
id: "syntax_to_plan/artifact-output-bound/one-sentence-without-topic"
stage: "syntax_to_plan"
family: "artifact-output-bound"
origin: "eval/stages/output-bound-cases.mjs#syntax_to_plan/artifact-output-bound/one-sentence-without-topic"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a story in one sentence."
@request syntax.clause form=imperative verb="Write" complement=$artifact
@artifact syntax.nominal head="story" dependent="a"
@count syntax.relation marker="in" from=$request to=$quantity attachment=ambiguous
@quantity syntax.nominal head="sentence" dependent="one"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$artifact artifact=story
@bound plan.output_bound goal=$goal source=$quantity unit=sentence min=1 max=1
@actor plan.actor_binding goal=$goal domain=traveller actor="The traveler"
```
