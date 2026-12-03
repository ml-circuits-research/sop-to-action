---
id: "syntax_to_plan/text-source-boundaries/reverse-reader-fragment-dependent"
stage: "syntax_to_plan"
family: "text-source-boundaries"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/text-source-boundaries/reverse-reader-fragment-dependent"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=fragment complement=$body
@body syntax.nominal dependent="Reverse" dependent="Δ" head="όνειρο"
@turn.input turn.input text="Reverse \"Δ όνειρο\"."
```

## Result

### Variant 1

```sop
@goal plan.text_goal source=$turn.input syntax=$q mode=reverse text="Δ όνειρο"
```
