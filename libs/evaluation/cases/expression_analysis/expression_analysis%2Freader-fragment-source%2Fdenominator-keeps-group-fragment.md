---
id: "expression_analysis/reader-fragment-source/denominator-keeps-group-fragment"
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
@turn turn.input text="  12 / (3 - 2)  "
@q syntax.clause form=fragment complement=$subject
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.5 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 token=$query.token.4 token=$query.token.5 token=$query.token.6 node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3 node=$query.node.4 node=$query.node.5
@query.token.0 expr.token turn=$turn index=0 kind=literal start=2 end=4 text="12" gap="" literal="12"
@query.token.1 expr.token turn=$turn index=1 kind=operator start=5 end=6 text="/" gap=" " lexeme=$expr.lexeme.divide operator=$expr.operator.divide
@query.token.2 expr.token turn=$turn index=2 kind=open start=7 end=8 text="(" gap=" "
@query.token.3 expr.token turn=$turn index=3 kind=literal start=8 end=9 text="3" gap="" literal="3"
@query.token.4 expr.token turn=$turn index=4 kind=operator start=10 end=11 text="-" gap=" " lexeme=$expr.lexeme.minus operator=$expr.operator.minus operator=$expr.operator.negative
@query.token.5 expr.token turn=$turn index=5 kind=literal start=12 end=13 text="2" gap=" " literal="2"
@query.token.6 expr.token turn=$turn index=6 kind=close start=13 end=14 text=")" gap=""
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=2 end=4 literal="12"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.3 start=8 end=9 literal="3"
@query.node.2 expr.node turn=$turn kind=literal token=$query.token.5 start=12 end=13 literal="2"
@query.node.3 expr.node turn=$turn kind=infix token=$query.token.4 start=8 end=13 operator=$expr.operator.minus left=$query.node.1 right=$query.node.2
@query.node.4 expr.node turn=$turn kind=group token=$query.token.2 start=7 end=14 child=$query.node.3 close=$query.token.6
@query.node.5 expr.node turn=$turn kind=infix token=$query.token.1 start=2 end=14 operator=$expr.operator.divide left=$query.node.0 right=$query.node.4
```
