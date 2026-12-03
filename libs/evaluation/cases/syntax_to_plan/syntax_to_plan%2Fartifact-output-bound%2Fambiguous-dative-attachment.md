---
id: "syntax_to_plan/artifact-output-bound/ambiguous-dative-attachment"
stage: "syntax_to_plan"
family: "artifact-output-bound"
origin: "eval/stages/output-bound-cases.mjs#syntax_to_plan/artifact-output-bound/ambiguous-dative-attachment"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Tell me a story about rabbits in five sentences."
@request syntax.clause form=imperative verb="Tell" complement=$listener complement=$artifact
@listener syntax.nominal head="me"
@artifact syntax.nominal head="story" dependent="a"
@about syntax.relation marker="about" from=$artifact to=$topic
@topic syntax.nominal head="rabbits"
@count syntax.relation marker="in" from=$request to=$quantity attachment=ambiguous
@quantity syntax.nominal head="sentences" dependent="five"
```

## Result

### Variant 1

```sop
# empty
```
