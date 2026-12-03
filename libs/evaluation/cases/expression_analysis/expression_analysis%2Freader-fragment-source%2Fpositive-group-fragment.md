---
id: "expression_analysis/reader-fragment-source/positive-group-fragment"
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
@turn turn.input text="  +(3 - 2)  "
@q syntax.clause form=fragment complement=$subject
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.4 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 token=$query.token.4 token=$query.token.5 node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3 node=$query.node.4
@query.token.0 expr.token turn=$turn index=0 kind=operator start=2 end=3 text="+" gap="" lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive
@query.token.1 expr.token turn=$turn index=1 kind=open start=3 end=4 text="(" gap=""
@query.token.2 expr.token turn=$turn index=2 kind=literal start=4 end=5 text="3" gap="" literal="3"
@query.token.3 expr.token turn=$turn index=3 kind=operator start=6 end=7 text="-" gap=" " lexeme=$expr.lexeme.minus operator=$expr.operator.minus operator=$expr.operator.negative
@query.token.4 expr.token turn=$turn index=4 kind=literal start=8 end=9 text="2" gap=" " literal="2"
@query.token.5 expr.token turn=$turn index=5 kind=close start=9 end=10 text=")" gap=""
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.2 start=4 end=5 literal="3"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.4 start=8 end=9 literal="2"
@query.node.2 expr.node turn=$turn kind=infix token=$query.token.3 start=4 end=9 operator=$expr.operator.minus left=$query.node.0 right=$query.node.1
@query.node.3 expr.node turn=$turn kind=group token=$query.token.1 start=3 end=10 child=$query.node.2 close=$query.token.5
@query.node.4 expr.node turn=$turn kind=prefix token=$query.token.0 start=2 end=10 operator=$expr.operator.positive child=$query.node.3
```
