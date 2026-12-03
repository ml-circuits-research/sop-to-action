---
id: "syntax_to_plan/modifier/station"
stage: "syntax_to_plan"
family: "modifier"
origin: "eval/stages/cases.mjs#syntax_to_plan/modifier/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity modifier="usually"
@question syntax.nominal head="What"
@entity syntax.nominal head="Station" dependent="Alder" dependent="Research"
```

## Result

### Variant 1

```sop
# empty
```
