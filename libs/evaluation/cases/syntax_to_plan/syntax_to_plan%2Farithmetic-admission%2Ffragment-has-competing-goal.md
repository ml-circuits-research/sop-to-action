---
id: "syntax_to_plan/arithmetic-admission/fragment-has-competing-goal"
stage: "syntax_to_plan"
family: "arithmetic-admission"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/arithmetic-admission/fragment-has-competing-goal"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=fragment complement=$expression
@expression syntax.nominal head="expression"
@other syntax.clause form=imperative verb="Explain"
@turn.input turn.input text="8 × 7"
```

## Result

### Variant 1

```sop
# empty
```
