---
id: "expression_analysis/arithmetic-question-source/all-lexical-operands-question"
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
@turn turn.input text="What is Twelve minus nine?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2 node=$query.node.0 node=$query.node.1 node=$query.node.2
@query.token.0 expr.token turn=$turn index=0 kind=literal start=8 end=14 text="Twelve" gap="" literal="12" lexeme=$expr.lexeme.twelve
@query.token.1 expr.token turn=$turn index=1 kind=operator start=15 end=20 text="minus" gap=" " lexeme=$expr.lexeme.minus_word operator=$expr.operator.minus operator=$expr.operator.negative
@query.token.2 expr.token turn=$turn index=2 kind=literal start=21 end=25 text="nine" gap=" " literal="9" lexeme=$expr.lexeme.nine
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=8 end=14 literal="12"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.2 start=21 end=25 literal="9"
@query.node.2 expr.node turn=$turn kind=infix token=$query.token.1 start=8 end=25 operator=$expr.operator.minus left=$query.node.0 right=$query.node.1
```
