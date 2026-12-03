---
id: "expression_analysis/arithmetic-question-source/stacked-prefixes-question"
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
@turn turn.input text="What is -+8?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2 node=$query.node.0 node=$query.node.1 node=$query.node.2
@query.token.0 expr.token turn=$turn index=0 kind=operator start=8 end=9 text="-" gap="" lexeme=$expr.lexeme.minus operator=$expr.operator.minus operator=$expr.operator.negative
@query.token.1 expr.token turn=$turn index=1 kind=operator start=9 end=10 text="+" gap="" lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive
@query.token.2 expr.token turn=$turn index=2 kind=literal start=10 end=11 text="8" gap="" literal="8"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.2 start=10 end=11 literal="8"
@query.node.1 expr.node turn=$turn kind=prefix token=$query.token.1 start=9 end=11 operator=$expr.operator.positive child=$query.node.0
@query.node.2 expr.node turn=$turn kind=prefix token=$query.token.0 start=8 end=11 operator=$expr.operator.negative child=$query.node.1
```
