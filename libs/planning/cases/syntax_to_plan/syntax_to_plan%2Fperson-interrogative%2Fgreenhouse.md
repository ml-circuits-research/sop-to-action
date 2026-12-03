---
id: "syntax_to_plan/person-interrogative/greenhouse"
stage: "syntax_to_plan"
family: "person-interrogative"
origin: "eval/stages/cases.mjs#syntax_to_plan/person-interrogative/greenhouse"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="was" subject=$question complement=$entity
@question syntax.nominal head="Who"
@entity syntax.nominal head="Lloyd" dependent="Samira"
```

## Result

### Variant 1

```sop
@expected plan.goal source=$clause label="Samira Lloyd" relation=description
```
