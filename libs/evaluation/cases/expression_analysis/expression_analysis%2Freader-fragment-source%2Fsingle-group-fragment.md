---
id: "expression_analysis/reader-fragment-source/single-group-fragment"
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
@turn turn.input text="  ( .1 )  "
@q syntax.clause form=fragment complement=$subject
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.1 token=$query.token.0 token=$query.token.1 token=$query.token.2 node=$query.node.0 node=$query.node.1
@query.token.0 expr.token turn=$turn index=0 kind=open start=2 end=3 text="(" gap=""
@query.token.1 expr.token turn=$turn index=1 kind=literal start=4 end=6 text=".1" gap=" " literal=".1"
@query.token.2 expr.token turn=$turn index=2 kind=close start=7 end=8 text=")" gap=" "
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.1 start=4 end=6 literal=".1"
@query.node.1 expr.node turn=$turn kind=group token=$query.token.0 start=2 end=8 child=$query.node.0 close=$query.token.2
```
