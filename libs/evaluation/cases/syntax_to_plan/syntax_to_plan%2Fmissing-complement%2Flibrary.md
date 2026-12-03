---
id: "syntax_to_plan/missing-complement/library"
stage: "syntax_to_plan"
family: "missing-complement"
origin: "eval/stages/cases.mjs#syntax_to_plan/missing-complement/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is" subject=$question
@question syntax.nominal head="What"
@entity syntax.nominal head="Library" dependent="Maple" dependent="Street" dependent="Public"
```

## Result

### Variant 1

```sop
# empty
```
