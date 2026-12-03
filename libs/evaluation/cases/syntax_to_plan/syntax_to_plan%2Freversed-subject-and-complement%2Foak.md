---
id: "syntax_to_plan/reversed-subject-and-complement/oak"
stage: "syntax_to_plan"
family: "reversed-subject-and-complement"
origin: "eval/stages/cases.mjs#syntax_to_plan/reversed-subject-and-complement/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@reordered.clause syntax.clause form=interrogative verb="were" subject=$entity complement=$question
@question syntax.nominal head="what"
@entity syntax.nominal head="Oak"
```

## Result

### Variant 1

```sop
@expected plan.goal source=$reordered.clause label="Oak" relation=description
```
