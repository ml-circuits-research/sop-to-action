---
id: "expression_analysis/reader-fragment-source/prefix-and-infix-uses-fragment"
stage: "expression_analysis"
family: "reader-fragment-source"
origin: "independent contract fixture: reader-fragment-source"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="  -5-2  "
@q syntax.clause form=fragment complement=$subject
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.3 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3
@query.token.0 expr.token turn=$turn index=0 kind=operator start=2 end=3 text="-" gap="" lexeme=$expr.lexeme.minus operator=$expr.operator.minus operator=$expr.operator.negative
@query.token.1 expr.token turn=$turn index=1 kind=literal start=3 end=4 text="5" gap="" literal="5"
@query.token.2 expr.token turn=$turn index=2 kind=operator start=4 end=5 text="-" gap="" lexeme=$expr.lexeme.minus operator=$expr.operator.minus operator=$expr.operator.negative
@query.token.3 expr.token turn=$turn index=3 kind=literal start=5 end=6 text="2" gap="" literal="2"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.1 start=3 end=4 literal="5"
@query.node.1 expr.node turn=$turn kind=prefix token=$query.token.0 start=2 end=4 operator=$expr.operator.negative child=$query.node.0
@query.node.2 expr.node turn=$turn kind=literal token=$query.token.3 start=5 end=6 literal="2"
@query.node.3 expr.node turn=$turn kind=infix token=$query.token.2 start=2 end=6 operator=$expr.operator.minus left=$query.node.1 right=$query.node.2
```
