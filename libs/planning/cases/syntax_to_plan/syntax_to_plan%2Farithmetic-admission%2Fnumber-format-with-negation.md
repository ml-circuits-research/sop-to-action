---
id: "syntax_to_plan/arithmetic-admission/number-format-with-negation"
stage: "syntax_to_plan"
family: "arithmetic-admission"
origin: "eval/stages/computation-cases.mjs#syntax_to_plan/arithmetic-admission/number-format-with-negation"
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
@format syntax.clause form=fragment complement=$number negation="not"
@number syntax.nominal head="number" dependent="Just" dependent="the"
@turn.input turn.input text="What is 34 + 15? Not just the number."
```

## Result

### Variant 1

```sop
# empty
```
