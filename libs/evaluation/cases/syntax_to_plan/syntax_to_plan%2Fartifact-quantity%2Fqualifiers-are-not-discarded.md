---
id: "syntax_to_plan/artifact-quantity/qualifiers-are-not-discarded"
stage: "syntax_to_plan"
family: "artifact-quantity"
origin: "eval/stages/artifact-cases.mjs#syntax_to_plan/artifact-quantity/qualifiers-are-not-discarded"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Create three funny stories."
@request syntax.clause form=imperative verb="Create" complement=$object
@object syntax.nominal head="stories" dependent="three" dependent="funny"
```

## Result

### Variant 1

```sop
# empty
```
