---
id: "expression_analysis/arithmetic-question-source/word-operator-case-question"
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
@turn turn.input text="What is 13 PLUS 29?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2 node=$query.node.0 node=$query.node.1 node=$query.node.2
@query.token.0 expr.token turn=$turn index=0 kind=literal start=8 end=10 text="13" gap="" literal="13"
@query.token.1 expr.token turn=$turn index=1 kind=operator start=11 end=15 text="PLUS" gap=" " lexeme=$expr.lexeme.plus_word operator=$expr.operator.plus operator=$expr.operator.positive
@query.token.2 expr.token turn=$turn index=2 kind=literal start=16 end=18 text="29" gap=" " literal="29"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=8 end=10 literal="13"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.2 start=16 end=18 literal="29"
@query.node.2 expr.node turn=$turn kind=infix token=$query.token.1 start=8 end=18 operator=$expr.operator.plus left=$query.node.0 right=$query.node.1
```
