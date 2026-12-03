---
id: "syntax_to_plan/coordinates-interrogative-case-fold/harbor"
stage: "syntax_to_plan"
family: "coordinates-interrogative-case-fold"
origin: "eval/stages/cases.mjs#syntax_to_plan/coordinates-interrogative-case-fold/harbor"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="are" subject=$question complement=$entity
@question syntax.nominal head="wHeRe"
@entity syntax.nominal head="Harbor" dependent="North"
```

## Result

### Variant 1

```sop
@expected plan.goal source=$clause label="North Harbor" relation=coordinates
```
