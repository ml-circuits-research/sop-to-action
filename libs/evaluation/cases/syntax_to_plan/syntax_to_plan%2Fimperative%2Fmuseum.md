---
id: "syntax_to_plan/imperative/museum"
stage: "syntax_to_plan"
family: "imperative"
origin: "eval/stages/cases.mjs#syntax_to_plan/imperative/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Name" subject=$question complement=$entity
@question syntax.nominal head="What"
@entity syntax.nominal head="Museum" dependent="River" dependent="History"
```

## Result

### Variant 1

```sop
# empty
```
