---
id: "expression_analysis/reader-fragment-source/same-precedence-left-associativity-fragment"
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
@turn turn.input text="  48 / 4 * 3  "
@q syntax.clause form=fragment complement=$subject
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.4 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 token=$query.token.4 node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3 node=$query.node.4
@query.token.0 expr.token turn=$turn index=0 kind=literal start=2 end=4 text="48" gap="" literal="48"
@query.token.1 expr.token turn=$turn index=1 kind=operator start=5 end=6 text="/" gap=" " lexeme=$expr.lexeme.divide operator=$expr.operator.divide
@query.token.2 expr.token turn=$turn index=2 kind=literal start=7 end=8 text="4" gap=" " literal="4"
@query.token.3 expr.token turn=$turn index=3 kind=operator start=9 end=10 text="*" gap=" " lexeme=$expr.lexeme.times operator=$expr.operator.times
@query.token.4 expr.token turn=$turn index=4 kind=literal start=11 end=12 text="3" gap=" " literal="3"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=2 end=4 literal="48"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.2 start=7 end=8 literal="4"
@query.node.2 expr.node turn=$turn kind=infix token=$query.token.1 start=2 end=8 operator=$expr.operator.divide left=$query.node.0 right=$query.node.1
@query.node.3 expr.node turn=$turn kind=literal token=$query.token.4 start=11 end=12 literal="3"
@query.node.4 expr.node turn=$turn kind=infix token=$query.token.3 start=2 end=12 operator=$expr.operator.times left=$query.node.2 right=$query.node.3
```
