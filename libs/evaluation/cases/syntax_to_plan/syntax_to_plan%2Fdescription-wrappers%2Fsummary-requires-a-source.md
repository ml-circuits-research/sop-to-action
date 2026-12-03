---
id: "syntax_to_plan/description-wrappers/summary-requires-a-source"
stage: "syntax_to_plan"
family: "description-wrappers"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-wrappers/summary-requires-a-source"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Provide a summary of permafrost."
@request syntax.clause form=imperative verb="Provide" complement=$wrapper
@wrapper syntax.nominal head="summary" dependent="a"
@subject syntax.nominal head="permafrost"
@of syntax.relation marker="of" from=$wrapper to=$subject
```

## Result

### Variant 1

```sop
# empty
```
