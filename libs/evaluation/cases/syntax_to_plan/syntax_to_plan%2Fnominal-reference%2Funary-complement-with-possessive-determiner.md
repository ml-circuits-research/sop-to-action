---
id: "syntax_to_plan/nominal-reference/unary-complement-with-possessive-determiner"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/unary-complement-with-possessive-determiner"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is their official language?"
@clause syntax.clause form=interrogative verb="is" subject=$query complement=$entity
@query syntax.nominal head="What"
@entity syntax.nominal head="language" dependent="their" dependent="official"
```

## Result

### Variant 1

```sop
# empty
```
