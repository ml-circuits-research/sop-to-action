---
id: "syntax_to_plan/unsupported-interrogative/library"
stage: "syntax_to_plan"
family: "unsupported-interrogative"
origin: "eval/stages/cases.mjs#syntax_to_plan/unsupported-interrogative/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity
@question syntax.nominal head="How"
@entity syntax.nominal head="Library" dependent="Maple" dependent="Street" dependent="Public"
```

## Result

### Variant 1

```sop
# empty
```
