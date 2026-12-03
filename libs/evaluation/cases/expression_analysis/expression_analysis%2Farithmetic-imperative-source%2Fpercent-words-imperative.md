---
id: "expression_analysis/arithmetic-imperative-source/percent-words-imperative"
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
@turn turn.input text="Compute 12.5 percent of 80."
@q syntax.clause form=imperative verb="Compute"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2 node=$query.node.0 node=$query.node.1 node=$query.node.2
@query.token.0 expr.token turn=$turn index=0 kind=literal start=8 end=12 text="12.5" gap="" literal="12.5"
@query.token.1 expr.token turn=$turn index=1 kind=operator start=13 end=23 text="percent of" gap=" " lexeme=$expr.lexeme.percent_of operator=$expr.operator.pct
@query.token.2 expr.token turn=$turn index=2 kind=literal start=24 end=26 text="80" gap=" " literal="80"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=8 end=12 literal="12.5"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.2 start=24 end=26 literal="80"
@query.node.2 expr.node turn=$turn kind=infix token=$query.token.1 start=8 end=26 operator=$expr.operator.pct left=$query.node.0 right=$query.node.1
```
