---
id: "syntax_to_plan/description-boundaries/causal-explanation"
stage: "syntax_to_plan"
family: "description-boundaries"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-boundaries/causal-explanation"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Explain the causes of volcanic eruptions."
@request syntax.clause form=imperative verb="Explain" complement=$wrapper
@wrapper syntax.nominal head="causes" dependent="the"
@subject syntax.nominal head="eruptions" dependent="volcanic"
@of syntax.relation marker="of" from=$wrapper to=$subject
```

## Result

### Variant 1

```sop
# empty
```
