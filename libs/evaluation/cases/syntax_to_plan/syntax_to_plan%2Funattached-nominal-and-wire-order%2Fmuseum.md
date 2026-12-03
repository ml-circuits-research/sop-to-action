---
id: "syntax_to_plan/unattached-nominal-and-wire-order/museum"
stage: "syntax_to_plan"
family: "unattached-nominal-and-wire-order"
origin: "eval/stages/cases.mjs#syntax_to_plan/unattached-nominal-and-wire-order/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@unattached syntax.nominal head="Price" dependent="Theo"
@entity syntax.nominal head="Museum" dependent="River" dependent="History"
@question syntax.nominal head="What"
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity
```

## Result

### Variant 1

```sop
@expected plan.goal source=$clause label="River History Museum" relation=description
```
