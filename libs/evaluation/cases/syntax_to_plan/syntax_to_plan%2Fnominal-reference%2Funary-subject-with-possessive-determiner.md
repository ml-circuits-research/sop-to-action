---
id: "syntax_to_plan/nominal-reference/unary-subject-with-possessive-determiner"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/unary-subject-with-possessive-determiner"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is its climate?"
@clause syntax.clause form=interrogative verb="is" subject=$entity complement=$query
@query syntax.nominal head="What"
@entity syntax.nominal head="climate" dependent="its"
```

## Result

### Variant 1

```sop
# empty
```
