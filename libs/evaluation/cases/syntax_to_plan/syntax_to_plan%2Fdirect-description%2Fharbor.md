---
id: "syntax_to_plan/direct-description/harbor"
stage: "syntax_to_plan"
family: "direct-description"
origin: "eval/stages/cases.mjs#syntax_to_plan/direct-description/harbor"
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
@entity syntax.nominal head="Harbor" dependent="North"
```

## Result

### Variant 1

```sop
@expected plan.goal source=$clause label="North Harbor" relation=description
```
