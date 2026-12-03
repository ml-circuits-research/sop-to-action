---
id: "syntax_to_plan/nominal-reference/unary-fused-possessive-nominal"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/unary-fused-possessive-nominal"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Who is our representative?"
@clause syntax.clause form=interrogative verb="is" subject=$entity complement=$query
@query syntax.nominal head="Who"
@entity syntax.nominal head="our representative"
```

## Result

### Variant 1

```sop
# empty
```
