---
id: "syntax_to_plan/unattached-nominal-and-wire-order/library"
stage: "syntax_to_plan"
family: "unattached-nominal-and-wire-order"
origin: "eval/stages/cases.mjs#syntax_to_plan/unattached-nominal-and-wire-order/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@unattached syntax.nominal head="Vale" dependent="Nora"
@entity syntax.nominal head="Library" dependent="Maple" dependent="Street" dependent="Public"
@question syntax.nominal head="What"
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity
```

## Result

### Variant 1

```sop
@expected plan.goal source=$clause label="Maple Street Public Library" relation=description
```
