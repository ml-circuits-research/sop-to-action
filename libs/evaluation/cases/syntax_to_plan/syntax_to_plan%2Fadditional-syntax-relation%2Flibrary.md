---
id: "syntax_to_plan/additional-syntax-relation/library"
stage: "syntax_to_plan"
family: "additional-syntax-relation"
origin: "eval/stages/cases.mjs#syntax_to_plan/additional-syntax-relation/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity
@question syntax.nominal head="What"
@entity syntax.nominal head="Library" dependent="Maple" dependent="Street" dependent="Public"
@attachment syntax.relation from=$clause to=$entity marker="near"
```

## Result

### Variant 1

```sop
# empty
```
