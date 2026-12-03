---
id: "syntax_to_plan/artifact-output-bound/compound-source-must-name-the-artifact"
stage: "syntax_to_plan"
family: "artifact-output-bound"
origin: "eval/stages/output-bound-cases.mjs#syntax_to_plan/artifact-output-bound/compound-source-must-name-the-artifact"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a five sentence story about a five-sentence poem."
@request syntax.clause form=imperative verb="Write" complement=$artifact
@artifact syntax.nominal head="story" dependent="a" dependent="five" dependent="sentence"
@about syntax.relation marker="about" from=$artifact to=$topic
@topic syntax.nominal head="rabbits"
```

## Result

### Variant 1

```sop
# empty
```
