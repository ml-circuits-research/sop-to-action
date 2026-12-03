---
id: "syntax_to_plan/reversed-subject-and-complement/museum"
stage: "syntax_to_plan"
family: "reversed-subject-and-complement"
origin: "eval/stages/cases.mjs#syntax_to_plan/reversed-subject-and-complement/museum"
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
@entity syntax.nominal head="Museum" dependent="River" dependent="History"
```

## Result

### Variant 1

```sop
@expected plan.goal source=$reordered.clause label="River History Museum" relation=description
```
