---
id: "expression_analysis/arithmetic-question-source/separator-before-authorized-infix-question"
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
@turn turn.input text="What is 8, + 1?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 node=$query.node.0 node=$query.node.1 node=$query.node.2
@query.token.0 expr.token turn=$turn index=0 kind=literal start=8 end=9 text="8" gap="" literal="8"
@query.token.1 expr.token turn=$turn index=1 kind=separator start=9 end=10 text="," gap=""
@query.token.2 expr.token turn=$turn index=2 kind=operator start=11 end=12 text="+" gap=" " lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive
@query.token.3 expr.token turn=$turn index=3 kind=literal start=13 end=14 text="1" gap=" " literal="1"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=8 end=9 literal="8"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.3 start=13 end=14 literal="1"
@query.node.2 expr.node turn=$turn kind=infix token=$query.token.2 start=8 end=14 operator=$expr.operator.plus left=$query.node.0 right=$query.node.1 separator=$query.token.1
```
