---
id: "syntax_to_plan/multiple-complements/library"
stage: "syntax_to_plan"
family: "multiple-complements"
origin: "eval/stages/cases.mjs#syntax_to_plan/multiple-complements/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity complement=$question
@question syntax.nominal head="What"
@entity syntax.nominal head="Library" dependent="Maple" dependent="Street" dependent="Public"
```

## Result

### Variant 1

```sop
# empty
```
