---
id: "syntax_to_plan/modifier/beacon"
stage: "syntax_to_plan"
family: "modifier"
origin: "eval/stages/cases.mjs#syntax_to_plan/modifier/beacon"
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
@entity syntax.nominal head="7" dependent="Beacon" dependent="No."
```

## Result

### Variant 1

```sop
# empty
```
