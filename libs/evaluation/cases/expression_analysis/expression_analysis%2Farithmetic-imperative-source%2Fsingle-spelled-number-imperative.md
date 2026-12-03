---
id: "expression_analysis/arithmetic-imperative-source/single-spelled-number-imperative"
stage: "expression_analysis"
family: "arithmetic-imperative-source"
origin: "independent contract fixture: arithmetic-imperative-source"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Compute Eleven."
@q syntax.clause form=imperative verb="Compute"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.0 token=$query.token.0 node=$query.node.0
@query.token.0 expr.token turn=$turn index=0 kind=literal start=8 end=14 text="Eleven" gap="" literal="11" lexeme=$expr.lexeme.eleven
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=8 end=14 literal="11"
```
