---
id: "syntax_to_plan/direct-description/museum"
stage: "syntax_to_plan"
family: "direct-description"
origin: "eval/stages/cases.mjs#syntax_to_plan/direct-description/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity
@question syntax.nominal head="What"
@entity syntax.nominal head="Museum" dependent="River" dependent="History"
```

## Result

### Variant 1

```sop
@expected plan.goal source=$clause label="River History Museum" relation=description
```
