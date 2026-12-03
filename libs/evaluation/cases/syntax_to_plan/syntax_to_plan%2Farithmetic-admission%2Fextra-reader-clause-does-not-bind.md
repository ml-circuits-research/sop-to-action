---
id: "syntax_to_plan/arithmetic-admission/extra-reader-clause-does-not-bind"
stage: "syntax_to_plan"
family: "arithmetic-admission"
origin: "eval/stages/computation-cases.mjs#syntax_to_plan/arithmetic-admission/extra-reader-clause-does-not-bind"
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
@format syntax.clause form=fragment complement=$number
@number syntax.nominal head="number" dependent="Just" dependent="the"
@extra syntax.clause form=imperative verb="Show"
@turn.input turn.input text="What is 34 + 15? Just the number."
```

## Result

### Variant 1

```sop
# empty
```
