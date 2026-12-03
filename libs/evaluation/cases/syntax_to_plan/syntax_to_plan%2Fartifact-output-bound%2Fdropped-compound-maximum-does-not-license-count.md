---
id: "syntax_to_plan/artifact-output-bound/dropped-compound-maximum-does-not-license-count"
stage: "syntax_to_plan"
family: "artifact-output-bound"
origin: "eval/stages/output-bound-cases.mjs#syntax_to_plan/artifact-output-bound/dropped-compound-maximum-does-not-license-count"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write an up to five-sentence story about rabbits."
@request syntax.clause form=imperative verb="Write" complement=$artifact
@artifact syntax.nominal head="story" dependent="an" dependent="five" dependent="sentence"
@about syntax.relation marker="about" from=$artifact to=$topic
@topic syntax.nominal head="rabbits"
```

## Result

### Variant 1

```sop
# empty
```
