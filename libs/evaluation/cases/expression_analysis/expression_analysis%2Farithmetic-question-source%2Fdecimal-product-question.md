---
id: "expression_analysis/arithmetic-question-source/decimal-product-question"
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
@turn turn.input text="What is 1.20 * .75?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2 node=$query.node.0 node=$query.node.1 node=$query.node.2
@query.token.0 expr.token turn=$turn index=0 kind=literal start=8 end=12 text="1.20" gap="" literal="1.20"
@query.token.1 expr.token turn=$turn index=1 kind=operator start=13 end=14 text="*" gap=" " lexeme=$expr.lexeme.times operator=$expr.operator.times
@query.token.2 expr.token turn=$turn index=2 kind=literal start=15 end=18 text=".75" gap=" " literal=".75"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=8 end=12 literal="1.20"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.2 start=15 end=18 literal=".75"
@query.node.2 expr.node turn=$turn kind=infix token=$query.token.1 start=8 end=18 operator=$expr.operator.times left=$query.node.0 right=$query.node.1
```
