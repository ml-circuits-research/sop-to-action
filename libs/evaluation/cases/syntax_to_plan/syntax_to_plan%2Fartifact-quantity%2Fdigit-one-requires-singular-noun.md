---
id: "syntax_to_plan/artifact-quantity/digit-one-requires-singular-noun"
stage: "syntax_to_plan"
family: "artifact-quantity"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-quantity/digit-one-requires-singular-noun"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write 1 stories."
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="stories" dependent="1"
```

## Result

### Variant 1

```sop
# empty
```
