---
id: "expression_analysis/arithmetic-question-source/division-order-question"
stage: "expression_analysis"
family: "arithmetic-question-source"
origin: "independent contract fixture: arithmetic-question-source"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="What is 27 / 3?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2 node=$query.node.0 node=$query.node.1 node=$query.node.2
@query.token.0 expr.token turn=$turn index=0 kind=literal start=8 end=10 text="27" gap="" literal="27"
@query.token.1 expr.token turn=$turn index=1 kind=operator start=11 end=12 text="/" gap=" " lexeme=$expr.lexeme.divide operator=$expr.operator.divide
@query.token.2 expr.token turn=$turn index=2 kind=literal start=13 end=14 text="3" gap=" " literal="3"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=8 end=10 literal="27"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.2 start=13 end=14 literal="3"
@query.node.2 expr.node turn=$turn kind=infix token=$query.token.1 start=8 end=14 operator=$expr.operator.divide left=$query.node.0 right=$query.node.1
```
