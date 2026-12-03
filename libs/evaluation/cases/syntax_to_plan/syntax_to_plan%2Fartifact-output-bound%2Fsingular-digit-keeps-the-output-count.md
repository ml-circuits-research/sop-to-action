---
id: "syntax_to_plan/artifact-output-bound/singular-digit-keeps-the-output-count"
stage: "syntax_to_plan"
family: "artifact-output-bound"
origin: "eval/stages/output-bound-cases.mjs#syntax_to_plan/artifact-output-bound/singular-digit-keeps-the-output-count"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Create an outline about shorebirds in 1 sentence."
@request syntax.clause form=imperative verb="Create" complement=$artifact
@artifact syntax.nominal head="outline" dependent="an"
@about syntax.relation marker="about" from=$artifact to=$topic
@topic syntax.nominal head="shorebirds"
@count syntax.relation marker="in" from=$request to=$quantity attachment=ambiguous
@quantity syntax.nominal head="sentence" dependent="1"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$request object=$artifact artifact=outline topic="shorebirds" topic_source=$topic
@bound plan.output_bound goal=$goal source=$quantity unit=sentence min=1 max=1
```
