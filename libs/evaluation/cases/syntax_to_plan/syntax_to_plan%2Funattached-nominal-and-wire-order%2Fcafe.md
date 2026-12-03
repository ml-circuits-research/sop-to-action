---
id: "syntax_to_plan/unattached-nominal-and-wire-order/cafe"
stage: "syntax_to_plan"
family: "unattached-nominal-and-wire-order"
origin: "eval/stages/cases.mjs#syntax_to_plan/unattached-nominal-and-wire-order/cafe"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@unattached syntax.nominal head="Rivera" dependent="Ada"
@entity syntax.nominal head="Meridian" dependent="Café"
@question syntax.nominal head="What"
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity
```

## Result

### Variant 1

```sop
@expected plan.goal source=$clause label="Café Meridian" relation=description
```
