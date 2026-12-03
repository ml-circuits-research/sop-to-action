---
id: "expression_analysis/arithmetic-question-source/prefix-and-infix-uses-question"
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
@turn turn.input text="What is -5-2?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.3 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3
@query.token.0 expr.token turn=$turn index=0 kind=operator start=8 end=9 text="-" gap="" lexeme=$expr.lexeme.minus operator=$expr.operator.minus operator=$expr.operator.negative
@query.token.1 expr.token turn=$turn index=1 kind=literal start=9 end=10 text="5" gap="" literal="5"
@query.token.2 expr.token turn=$turn index=2 kind=operator start=10 end=11 text="-" gap="" lexeme=$expr.lexeme.minus operator=$expr.operator.minus operator=$expr.operator.negative
@query.token.3 expr.token turn=$turn index=3 kind=literal start=11 end=12 text="2" gap="" literal="2"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.1 start=9 end=10 literal="5"
@query.node.1 expr.node turn=$turn kind=prefix token=$query.token.0 start=8 end=10 operator=$expr.operator.negative child=$query.node.0
@query.node.2 expr.node turn=$turn kind=literal token=$query.token.3 start=11 end=12 literal="2"
@query.node.3 expr.node turn=$turn kind=infix token=$query.token.2 start=8 end=12 operator=$expr.operator.minus left=$query.node.1 right=$query.node.2
```
