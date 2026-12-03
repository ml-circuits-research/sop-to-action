---
id: "syntax_to_plan/text-source-boundaries/reverse-reader-fragment-head"
stage: "syntax_to_plan"
family: "text-source-boundaries"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/text-source-boundaries/reverse-reader-fragment-head"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=fragment complement=$body modifier="Étoile"
@body syntax.nominal head="Reverse"
@turn.input turn.input text="Reverse \"Étoile\"."
```

## Result

### Variant 1

```sop
@goal plan.text_goal source=$turn.input syntax=$q mode=reverse text="Étoile"
```
