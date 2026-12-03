---
id: "syntax_to_plan/unattached-nominal-and-wire-order/beacon"
stage: "syntax_to_plan"
family: "unattached-nominal-and-wire-order"
origin: "eval/stages/cases.mjs#syntax_to_plan/unattached-nominal-and-wire-order/beacon"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@unattached syntax.nominal head="Chen" dependent="Avery"
@entity syntax.nominal head="7" dependent="Beacon" dependent="No."
@question syntax.nominal head="What"
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity
```

## Result

### Variant 1

```sop
@expected plan.goal source=$clause label="Beacon No. 7" relation=description
```
