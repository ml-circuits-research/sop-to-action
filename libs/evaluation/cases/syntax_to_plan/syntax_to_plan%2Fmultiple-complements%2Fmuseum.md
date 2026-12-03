---
id: "syntax_to_plan/multiple-complements/museum"
stage: "syntax_to_plan"
family: "multiple-complements"
origin: "eval/stages/cases.mjs#syntax_to_plan/multiple-complements/museum"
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
@entity syntax.nominal head="Museum" dependent="River" dependent="History"
```

## Result

### Variant 1

```sop
# empty
```
