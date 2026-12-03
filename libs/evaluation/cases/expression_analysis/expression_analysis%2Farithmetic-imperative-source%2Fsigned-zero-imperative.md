---
id: "expression_analysis/arithmetic-imperative-source/signed-zero-imperative"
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
@turn turn.input text="Compute -0."
@q syntax.clause form=imperative verb="Compute"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.1 token=$query.token.0 token=$query.token.1 node=$query.node.0 node=$query.node.1
@query.token.0 expr.token turn=$turn index=0 kind=operator start=8 end=9 text="-" gap="" lexeme=$expr.lexeme.minus operator=$expr.operator.minus operator=$expr.operator.negative
@query.token.1 expr.token turn=$turn index=1 kind=literal start=9 end=10 text="0" gap="" literal="0"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.1 start=9 end=10 literal="0"
@query.node.1 expr.node turn=$turn kind=prefix token=$query.token.0 start=8 end=10 operator=$expr.operator.negative child=$query.node.0
```
