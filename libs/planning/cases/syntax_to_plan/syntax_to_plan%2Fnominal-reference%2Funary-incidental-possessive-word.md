---
id: "syntax_to_plan/nominal-reference/unary-incidental-possessive-word"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/unary-incidental-possessive-word"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is The our Dialect?"
@clause syntax.clause form=interrogative verb="is" subject=$entity complement=$query
@query syntax.nominal head="What"
@entity syntax.nominal head="Dialect" dependent="The" dependent="our"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause relation=description label="The our Dialect"
```
