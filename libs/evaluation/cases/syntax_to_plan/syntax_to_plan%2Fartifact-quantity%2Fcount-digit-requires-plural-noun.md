---
id: "syntax_to_plan/artifact-quantity/count-digit-requires-plural-noun"
stage: "syntax_to_plan"
family: "artifact-quantity"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-quantity/count-digit-requires-plural-noun"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write 3 story."
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="story" dependent="3"
```

## Result

### Variant 1

```sop
# empty
```
