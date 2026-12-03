---
id: "syntax_to_plan/nominal-reference/comparison-with-fused-possessive"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/comparison-with-fused-possessive"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Compare my neighborhood with Lisbon."
@clause syntax.clause form=imperative verb="Compare" complement=$left
@left syntax.nominal head="my neighborhood"
@right syntax.nominal head="Lisbon"
@with syntax.relation from=$left to=$right marker="with"
```

## Result

### Variant 1

```sop
# empty
```
