---
id: "syntax_to_plan/reversed-subject-and-complement/library"
stage: "syntax_to_plan"
family: "reversed-subject-and-complement"
origin: "eval/stages/cases.mjs#syntax_to_plan/reversed-subject-and-complement/library"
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
@entity syntax.nominal head="Library" dependent="Maple" dependent="Street" dependent="Public"
```

## Result

### Variant 1

```sop
@expected plan.goal source=$reordered.clause label="Maple Street Public Library" relation=description
```
