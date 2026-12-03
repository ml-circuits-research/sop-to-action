---
id: "syntax_to_plan/direct-description/library"
stage: "syntax_to_plan"
family: "direct-description"
origin: "eval/stages/cases.mjs#syntax_to_plan/direct-description/library"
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
```

## Result

### Variant 1

```sop
@expected plan.goal source=$clause label="Maple Street Public Library" relation=description
```
