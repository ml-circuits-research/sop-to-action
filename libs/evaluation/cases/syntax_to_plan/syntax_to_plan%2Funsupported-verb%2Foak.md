---
id: "syntax_to_plan/unsupported-verb/oak"
stage: "syntax_to_plan"
family: "unsupported-verb"
origin: "eval/stages/cases.mjs#syntax_to_plan/unsupported-verb/oak"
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
@entity syntax.nominal head="Oak"
```

## Result

### Variant 1

```sop
# empty
```
