---
id: "syntax_to_plan/nominal-reference/unary-letter-remains-a-literal-label"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/unary-letter-remains-a-literal-label"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is I?"
@clause syntax.clause form=interrogative verb="is" subject=$entity complement=$query
@query syntax.nominal head="What"
@entity syntax.nominal head="I"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause relation=description label="I"
```
