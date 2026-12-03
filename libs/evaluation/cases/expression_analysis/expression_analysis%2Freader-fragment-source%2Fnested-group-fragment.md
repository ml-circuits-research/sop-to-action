---
id: "expression_analysis/reader-fragment-source/nested-group-fragment"
stage: "expression_analysis"
family: "reader-fragment-source"
origin: "independent contract fixture: reader-fragment-source"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="  ((4))  "
@q syntax.clause form=fragment complement=$subject
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2 token=$query.token.3 token=$query.token.4 node=$query.node.0 node=$query.node.1 node=$query.node.2
@query.token.0 expr.token turn=$turn index=0 kind=open start=2 end=3 text="(" gap=""
@query.token.1 expr.token turn=$turn index=1 kind=open start=3 end=4 text="(" gap=""
@query.token.2 expr.token turn=$turn index=2 kind=literal start=4 end=5 text="4" gap="" literal="4"
@query.token.3 expr.token turn=$turn index=3 kind=close start=5 end=6 text=")" gap=""
@query.token.4 expr.token turn=$turn index=4 kind=close start=6 end=7 text=")" gap=""
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.2 start=4 end=5 literal="4"
@query.node.1 expr.node turn=$turn kind=group token=$query.token.1 start=3 end=6 child=$query.node.0 close=$query.token.3
@query.node.2 expr.node turn=$turn kind=group token=$query.token.0 start=2 end=7 child=$query.node.1 close=$query.token.4
```
