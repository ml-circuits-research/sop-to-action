---
id: "syntax_to_plan/arithmetic-admission/pure-numeral-stays-referential"
stage: "syntax_to_plan"
family: "arithmetic-admission"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/arithmetic-admission/pure-numeral-stays-referential"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=interrogative verb="is" subject=$question complement=$number
@question syntax.nominal head="What"
@number syntax.nominal head="1998"
@turn.input turn.input text="What is 1998?"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$q relation=description label="1998"
```
