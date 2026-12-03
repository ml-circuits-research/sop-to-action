---
id: "syntax_to_plan/missing-complement/station"
stage: "syntax_to_plan"
family: "missing-complement"
origin: "eval/stages/cases.mjs#syntax_to_plan/missing-complement/station"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is" subject=$question
@question syntax.nominal head="What"
@entity syntax.nominal head="Station" dependent="Alder" dependent="Research"
```

## Result

### Variant 1

```sop
# empty
```
