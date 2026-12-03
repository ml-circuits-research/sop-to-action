---
id: "syntax_to_plan/artifact-output-bound/dropped-decimal-does-not-license-count"
stage: "syntax_to_plan"
family: "artifact-output-bound"
origin: "eval/stages/output-bound-cases.mjs#syntax_to_plan/artifact-output-bound/dropped-decimal-does-not-license-count"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a story about rabbits in 2.5 sentences."
@request syntax.clause form=imperative verb="Write" complement=$artifact
@artifact syntax.nominal head="story" dependent="a"
@about syntax.relation marker="about" from=$artifact to=$topic
@topic syntax.nominal head="rabbits"
@count syntax.relation marker="in" from=$request to=$quantity
@quantity syntax.nominal head="sentences" dependent="5"
```

## Result

### Variant 1

```sop
# empty
```
