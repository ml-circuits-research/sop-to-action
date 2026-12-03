---
id: "syntax_to_plan/unsupported-verb/library"
stage: "syntax_to_plan"
family: "unsupported-verb"
origin: "eval/stages/cases.mjs#syntax_to_plan/unsupported-verb/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="means" subject=$question complement=$entity
@question syntax.nominal head="What"
@entity syntax.nominal head="Library" dependent="Maple" dependent="Street" dependent="Public"
```

## Result

### Variant 1

```sop
# empty
```
