---
id: "syntax_to_plan/artifact-output-bound/mixed-obligations"
stage: "syntax_to_plan"
family: "artifact-output-bound"
origin: "eval/stages/output-bound-cases.mjs#syntax_to_plan/artifact-output-bound/mixed-obligations"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a story about rabbits in five sentences in French."
@request syntax.clause form=imperative verb="Write" complement=$artifact
@artifact syntax.nominal head="story" dependent="a"
@about syntax.relation marker="about" from=$artifact to=$topic
@topic syntax.nominal head="rabbits"
@count syntax.relation marker="in" from=$request to=$quantity attachment=ambiguous
@quantity syntax.nominal head="sentences" dependent="five"
@language.link syntax.relation marker="in" from=$quantity to=$language
@language syntax.nominal head="French"
```

## Result

### Variant 1

```sop
# empty
```
