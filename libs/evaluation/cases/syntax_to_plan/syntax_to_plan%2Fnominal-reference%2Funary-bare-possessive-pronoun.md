---
id: "syntax_to_plan/nominal-reference/unary-bare-possessive-pronoun"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/unary-bare-possessive-pronoun"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is yours?"
@clause syntax.clause form=interrogative verb="is" subject=$entity complement=$query
@query syntax.nominal head="What"
@entity syntax.nominal head="yours"
```

## Result

### Variant 1

```sop
# empty
```
