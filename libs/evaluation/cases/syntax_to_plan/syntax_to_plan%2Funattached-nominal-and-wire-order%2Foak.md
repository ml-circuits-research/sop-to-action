---
id: "syntax_to_plan/unattached-nominal-and-wire-order/oak"
stage: "syntax_to_plan"
family: "unattached-nominal-and-wire-order"
origin: "eval/stages/cases.mjs#syntax_to_plan/unattached-nominal-and-wire-order/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@unattached syntax.nominal head="Okafor" dependent="Iris"
@entity syntax.nominal head="Oak"
@question syntax.nominal head="What"
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity
```

## Result

### Variant 1

```sop
@expected plan.goal source=$clause label="Oak" relation=description
```
