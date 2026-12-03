---
id: "syntax_to_plan/artifact-quantity/range"
stage: "syntax_to_plan"
family: "artifact-quantity"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-quantity/range"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Write three to five stories."
@request syntax.clause form=imperative verb="Write" complement=$object
@object syntax.nominal head="stories" dependent="three" dependent="to" dependent="five"
```

## Result

### Variant 1

```sop
# empty
```
