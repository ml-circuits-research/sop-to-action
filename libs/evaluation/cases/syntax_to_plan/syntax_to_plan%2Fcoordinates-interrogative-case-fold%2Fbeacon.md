---
id: "syntax_to_plan/coordinates-interrogative-case-fold/beacon"
stage: "syntax_to_plan"
family: "coordinates-interrogative-case-fold"
origin: "eval/stages/cases.mjs#syntax_to_plan/coordinates-interrogative-case-fold/beacon"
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
@entity syntax.nominal head="7" dependent="Beacon" dependent="No."
```

## Result

### Variant 1

```sop
@expected plan.goal source=$clause label="Beacon No. 7" relation=coordinates
```
