---
id: "expression_analysis/arithmetic-question-source/newlines-in-group-question"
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
@turn turn.input text="What is (\n20\n-\n4\n)?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.3 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 token=$query.token.4 node=$query.node.0 node=$query.node.1 node=$query.node.2 node=$query.node.3
@query.token.0 expr.token turn=$turn index=0 kind=open start=8 end=9 text="(" gap=""
@query.token.1 expr.token turn=$turn index=1 kind=literal start=10 end=12 text="20" gap="\n" literal="20"
@query.token.2 expr.token turn=$turn index=2 kind=operator start=13 end=14 text="-" gap="\n" lexeme=$expr.lexeme.minus operator=$expr.operator.minus operator=$expr.operator.negative
@query.token.3 expr.token turn=$turn index=3 kind=literal start=15 end=16 text="4" gap="\n" literal="4"
@query.token.4 expr.token turn=$turn index=4 kind=close start=17 end=18 text=")" gap="\n"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.1 start=10 end=12 literal="20"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.3 start=15 end=16 literal="4"
@query.node.2 expr.node turn=$turn kind=infix token=$query.token.2 start=10 end=16 operator=$expr.operator.minus left=$query.node.0 right=$query.node.1
@query.node.3 expr.node turn=$turn kind=group token=$query.token.0 start=8 end=18 child=$query.node.2 close=$query.token.4
```
