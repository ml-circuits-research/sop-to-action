---
id: "syntax_to_plan/direct-description/oak"
stage: "syntax_to_plan"
family: "direct-description"
origin: "eval/stages/cases.mjs#syntax_to_plan/direct-description/oak"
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
@entity syntax.nominal head="Oak"
```

## Result

### Variant 1

```sop
@expected plan.goal source=$clause label="Oak" relation=description
```
