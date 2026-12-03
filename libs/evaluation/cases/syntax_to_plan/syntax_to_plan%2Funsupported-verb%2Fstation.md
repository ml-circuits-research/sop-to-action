---
id: "syntax_to_plan/unsupported-verb/station"
stage: "syntax_to_plan"
family: "unsupported-verb"
origin: "eval/stages/cases.mjs#syntax_to_plan/unsupported-verb/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="means" subject=$question complement=$entity
@question syntax.nominal head="What"
@entity syntax.nominal head="Station" dependent="Alder" dependent="Research"
```

## Result

### Variant 1

```sop
# empty
```
