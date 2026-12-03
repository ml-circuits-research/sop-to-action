---
id: "expression_analysis/reader-fragment-source/three-binary-precedence-levels-fragment"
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
@turn turn.input text="  4 + 6 / 3 - 1  "
@q syntax.clause form=fragment complement=$subject
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.6 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 token=$query.token.4 token=$query.token.5 token=$query.token.6 node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3 node=$query.node.4 node=$query.node.5 node=$query.node.6
@query.token.0 expr.token turn=$turn index=0 kind=literal start=2 end=3 text="4" gap="" literal="4"
@query.token.1 expr.token turn=$turn index=1 kind=operator start=4 end=5 text="+" gap=" " lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive
@query.token.2 expr.token turn=$turn index=2 kind=literal start=6 end=7 text="6" gap=" " literal="6"
@query.token.3 expr.token turn=$turn index=3 kind=operator start=8 end=9 text="/" gap=" " lexeme=$expr.lexeme.divide operator=$expr.operator.divide
@query.token.4 expr.token turn=$turn index=4 kind=literal start=10 end=11 text="3" gap=" " literal="3"
@query.token.5 expr.token turn=$turn index=5 kind=operator start=12 end=13 text="-" gap=" " lexeme=$expr.lexeme.minus operator=$expr.operator.minus operator=$expr.operator.negative
@query.token.6 expr.token turn=$turn index=6 kind=literal start=14 end=15 text="1" gap=" " literal="1"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=2 end=3 literal="4"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.2 start=6 end=7 literal="6"
@query.node.2 expr.node turn=$turn kind=literal token=$query.token.4 start=10 end=11 literal="3"
@query.node.3 expr.node turn=$turn kind=infix token=$query.token.3 start=6 end=11 operator=$expr.operator.divide left=$query.node.1 right=$query.node.2
@query.node.4 expr.node turn=$turn kind=infix token=$query.token.1 start=2 end=11 operator=$expr.operator.plus left=$query.node.0 right=$query.node.3
@query.node.5 expr.node turn=$turn kind=literal token=$query.token.6 start=14 end=15 literal="1"
@query.node.6 expr.node turn=$turn kind=infix token=$query.token.5 start=2 end=15 operator=$expr.operator.minus left=$query.node.4 right=$query.node.5
```
