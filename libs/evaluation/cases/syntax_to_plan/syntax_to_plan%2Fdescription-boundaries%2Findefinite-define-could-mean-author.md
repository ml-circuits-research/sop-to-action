---
id: "syntax_to_plan/description-boundaries/indefinite-define-could-mean-author"
stage: "syntax_to_plan"
family: "description-boundaries"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-boundaries/indefinite-define-could-mean-author"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Define a function."
@request syntax.clause form=imperative verb="Define" complement=$subject
@subject syntax.nominal head="function" dependent="a"
```

## Result

### Variant 1

```sop
# empty
```
