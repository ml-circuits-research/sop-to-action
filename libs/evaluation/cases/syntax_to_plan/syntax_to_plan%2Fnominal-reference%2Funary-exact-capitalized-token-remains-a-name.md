---
id: "syntax_to_plan/nominal-reference/unary-exact-capitalized-token-remains-a-name"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/unary-exact-capitalized-token-remains-a-name"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is Her?"
@clause syntax.clause form=interrogative verb="is" subject=$query complement=$entity
@query syntax.nominal head="What"
@entity syntax.nominal head="Her"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause relation=description label="Her"
```
