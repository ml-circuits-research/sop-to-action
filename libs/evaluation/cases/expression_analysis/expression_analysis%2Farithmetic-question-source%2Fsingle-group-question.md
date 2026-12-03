---
id: "expression_analysis/arithmetic-question-source/single-group-question"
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
@turn turn.input text="What is ( .1 )?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.1 token=$query.token.0 token=$query.token.1 token=$query.token.2 node=$query.node.0 node=$query.node.1
@query.token.0 expr.token turn=$turn index=0 kind=open start=8 end=9 text="(" gap=""
@query.token.1 expr.token turn=$turn index=1 kind=literal start=10 end=12 text=".1" gap=" " literal=".1"
@query.token.2 expr.token turn=$turn index=2 kind=close start=13 end=14 text=")" gap=" "
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.1 start=10 end=12 literal=".1"
@query.node.1 expr.node turn=$turn kind=group token=$query.token.0 start=8 end=14 child=$query.node.0 close=$query.token.2
```
