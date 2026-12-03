---
id: "syntax_to_plan/missing-subject/harbor"
stage: "syntax_to_plan"
family: "missing-subject"
origin: "eval/stages/cases.mjs#syntax_to_plan/missing-subject/harbor"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is" complement=$entity
@question syntax.nominal head="What"
@entity syntax.nominal head="Harbor" dependent="North"
```

## Result

### Variant 1

```sop
# empty
```
