---
id: "syntax_to_plan/text-source-boundaries/mismatched-quote-pairs"
stage: "syntax_to_plan"
family: "text-source-boundaries"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/text-source-boundaries/mismatched-quote-pairs"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Reverse" complement=$body
@body syntax.nominal head="tulip"
@turn.input turn.input text="Reverse “tulip\"."
```

## Result

### Variant 1

```sop
# empty
```
