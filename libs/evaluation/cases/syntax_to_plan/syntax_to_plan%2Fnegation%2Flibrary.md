---
id: "syntax_to_plan/negation/library"
stage: "syntax_to_plan"
family: "negation"
origin: "eval/stages/cases.mjs#syntax_to_plan/negation/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity negation="not"
@question syntax.nominal head="What"
@entity syntax.nominal head="Library" dependent="Maple" dependent="Street" dependent="Public"
```

## Result

### Variant 1

```sop
# empty
```
