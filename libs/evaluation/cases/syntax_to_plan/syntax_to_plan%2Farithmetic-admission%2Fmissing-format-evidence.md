---
id: "syntax_to_plan/arithmetic-admission/missing-format-evidence"
stage: "syntax_to_plan"
family: "arithmetic-admission"
origin: "eval/stages/computation-cases.mjs#syntax_to_plan/arithmetic-admission/missing-format-evidence"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=interrogative verb="is" subject=$what complement=$expression
@what syntax.nominal head="What"
@expression syntax.nominal head="expression"
@turn.input turn.input text="What is 34 + 15? Just the number."
```

## Result

### Variant 1

```sop
# empty
```
