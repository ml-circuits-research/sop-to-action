---
id: "syntax_to_plan/artifact-quantity/count-word-requires-plural-noun"
stage: "syntax_to_plan"
family: "artifact-quantity"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-quantity/count-word-requires-plural-noun"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write three story."
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="story" dependent="three"
```

## Result

### Variant 1

```sop
# empty
```
