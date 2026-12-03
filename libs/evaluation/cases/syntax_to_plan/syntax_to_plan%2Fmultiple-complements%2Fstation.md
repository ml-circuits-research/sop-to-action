---
id: "syntax_to_plan/multiple-complements/station"
stage: "syntax_to_plan"
family: "multiple-complements"
origin: "eval/stages/cases.mjs#syntax_to_plan/multiple-complements/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity complement=$question
@question syntax.nominal head="What"
@entity syntax.nominal head="Station" dependent="Alder" dependent="Research"
```

## Result

### Variant 1

```sop
# empty
```
