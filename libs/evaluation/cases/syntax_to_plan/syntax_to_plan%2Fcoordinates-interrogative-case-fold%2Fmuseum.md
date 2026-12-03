---
id: "syntax_to_plan/coordinates-interrogative-case-fold/museum"
stage: "syntax_to_plan"
family: "coordinates-interrogative-case-fold"
origin: "eval/stages/cases.mjs#syntax_to_plan/coordinates-interrogative-case-fold/museum"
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
@entity syntax.nominal head="Museum" dependent="River" dependent="History"
```

## Result

### Variant 1

```sop
@expected plan.goal source=$clause label="River History Museum" relation=coordinates
```
