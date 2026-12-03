---
id: "syntax_to_plan/text-source-boundaries/count-attachment-from-wrong-origin"
stage: "syntax_to_plan"
family: "text-source-boundaries"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/text-source-boundaries/count-attachment-from-wrong-origin"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Count" complement=$body
@body syntax.nominal head="aba"
@in syntax.relation marker="in" from=$body to=$sample
@sample syntax.nominal head="aba aba"
@turn.input turn.input text="Count \"aba\" in \"aba aba\"."
```

## Result

### Variant 1

```sop
# empty
```
