---
id: "syntax_to_plan/text-source-boundaries/reverse-explicitly-quoted"
stage: "syntax_to_plan"
family: "text-source-boundaries"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/text-source-boundaries/reverse-explicitly-quoted"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Reverse" complement=$body
@body syntax.nominal head="opal"
@turn.input turn.input text="Reverse the text “windswept opal”."
```

## Result

### Variant 1

```sop
@goal plan.text_goal source=$turn.input syntax=$q mode=reverse text="windswept opal"
```
