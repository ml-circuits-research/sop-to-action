---
id: "syntax_to_plan/modifier/museum"
stage: "syntax_to_plan"
family: "modifier"
origin: "eval/stages/cases.mjs#syntax_to_plan/modifier/museum"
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
@entity syntax.nominal head="Museum" dependent="River" dependent="History"
```

## Result

### Variant 1

```sop
# empty
```
