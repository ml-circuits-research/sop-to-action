---
id: "expression_analysis/arithmetic-question-source/precedence-right-product-question"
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
@turn turn.input text="What is 5 + 3 * 2?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.4 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 token=$query.token.4 node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3 node=$query.node.4
@query.token.0 expr.token turn=$turn index=0 kind=literal start=8 end=9 text="5" gap="" literal="5"
@query.token.1 expr.token turn=$turn index=1 kind=operator start=10 end=11 text="+" gap=" " lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive
@query.token.2 expr.token turn=$turn index=2 kind=literal start=12 end=13 text="3" gap=" " literal="3"
@query.token.3 expr.token turn=$turn index=3 kind=operator start=14 end=15 text="*" gap=" " lexeme=$expr.lexeme.times operator=$expr.operator.times
@query.token.4 expr.token turn=$turn index=4 kind=literal start=16 end=17 text="2" gap=" " literal="2"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=8 end=9 literal="5"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.2 start=12 end=13 literal="3"
@query.node.2 expr.node turn=$turn kind=literal token=$query.token.4 start=16 end=17 literal="2"
@query.node.3 expr.node turn=$turn kind=infix token=$query.token.3 start=12 end=17 operator=$expr.operator.times left=$query.node.1 right=$query.node.2
@query.node.4 expr.node turn=$turn kind=infix token=$query.token.1 start=8 end=17 operator=$expr.operator.plus left=$query.node.0 right=$query.node.3
```
