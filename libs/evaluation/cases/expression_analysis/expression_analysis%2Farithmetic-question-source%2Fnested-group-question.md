---
id: "expression_analysis/arithmetic-question-source/nested-group-question"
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
@turn turn.input text="What is ((4))?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 token=$query.token.4 node=$query.node.0 node=$query.node.1 node=$query.node.2
@query.token.0 expr.token turn=$turn index=0 kind=open start=8 end=9 text="(" gap=""
@query.token.1 expr.token turn=$turn index=1 kind=open start=9 end=10 text="(" gap=""
@query.token.2 expr.token turn=$turn index=2 kind=literal start=10 end=11 text="4" gap="" literal="4"
@query.token.3 expr.token turn=$turn index=3 kind=close start=11 end=12 text=")" gap=""
@query.token.4 expr.token turn=$turn index=4 kind=close start=12 end=13 text=")" gap=""
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.2 start=10 end=11 literal="4"
@query.node.1 expr.node turn=$turn kind=group token=$query.token.1 start=9 end=12 child=$query.node.0 close=$query.token.3
@query.node.2 expr.node turn=$turn kind=group token=$query.token.0 start=8 end=13 child=$query.node.1 close=$query.token.4
```
