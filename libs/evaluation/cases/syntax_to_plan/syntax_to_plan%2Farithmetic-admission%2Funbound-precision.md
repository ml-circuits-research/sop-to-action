---
id: "syntax_to_plan/arithmetic-admission/unbound-precision"
stage: "syntax_to_plan"
family: "arithmetic-admission"
origin: "eval/stages/computation-cases.mjs#syntax_to_plan/arithmetic-admission/unbound-precision"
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
@format syntax.clause form=imperative verb="Answer"
@turn.input turn.input text="What is 12 / (3 - 2)? Answer to two decimal places."
```

## Result

### Variant 1

```sop
# empty
```
