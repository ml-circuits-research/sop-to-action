---
id: "expression_analysis/arithmetic-question-source/parentheses-change-precedence-question"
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
@turn turn.input text="What is (8 + 3) * 2?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.5 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 token=$query.token.4 token=$query.token.5 token=$query.token.6 node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3 node=$query.node.4 node=$query.node.5
@query.token.0 expr.token turn=$turn index=0 kind=open start=8 end=9 text="(" gap=""
@query.token.1 expr.token turn=$turn index=1 kind=literal start=9 end=10 text="8" gap="" literal="8"
@query.token.2 expr.token turn=$turn index=2 kind=operator start=11 end=12 text="+" gap=" " lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive
@query.token.3 expr.token turn=$turn index=3 kind=literal start=13 end=14 text="3" gap=" " literal="3"
@query.token.4 expr.token turn=$turn index=4 kind=close start=14 end=15 text=")" gap=""
@query.token.5 expr.token turn=$turn index=5 kind=operator start=16 end=17 text="*" gap=" " lexeme=$expr.lexeme.times operator=$expr.operator.times
@query.token.6 expr.token turn=$turn index=6 kind=literal start=18 end=19 text="2" gap=" " literal="2"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.1 start=9 end=10 literal="8"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.3 start=13 end=14 literal="3"
@query.node.2 expr.node turn=$turn kind=infix token=$query.token.2 start=9 end=14 operator=$expr.operator.plus left=$query.node.0 right=$query.node.1
@query.node.3 expr.node turn=$turn kind=group token=$query.token.0 start=8 end=15 child=$query.node.2 close=$query.token.4
@query.node.4 expr.node turn=$turn kind=literal token=$query.token.6 start=18 end=19 literal="2"
@query.node.5 expr.node turn=$turn kind=infix token=$query.token.5 start=8 end=19 operator=$expr.operator.times left=$query.node.3 right=$query.node.4
```
