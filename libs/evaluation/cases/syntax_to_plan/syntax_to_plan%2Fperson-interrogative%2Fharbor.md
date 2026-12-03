---
id: "syntax_to_plan/person-interrogative/harbor"
stage: "syntax_to_plan"
family: "person-interrogative"
origin: "eval/stages/cases.mjs#syntax_to_plan/person-interrogative/harbor"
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
@entity syntax.nominal head="Reed" dependent="Amelia"
```

## Result

### Variant 1

```sop
@expected plan.goal source=$clause label="Amelia Reed" relation=description
```
