---
id: "expression_analysis/reader-fragment-source/unicode-minus-fragment"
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
@turn turn.input text="  18 − 7  "
@q syntax.clause form=fragment complement=$subject
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2 node=$query.node.0 node=$query.node.1 node=$query.node.2
@query.token.0 expr.token turn=$turn index=0 kind=literal start=2 end=4 text="18" gap="" literal="18"
@query.token.1 expr.token turn=$turn index=1 kind=operator start=5 end=6 text="−" gap=" " lexeme=$expr.lexeme.uminus operator=$expr.operator.minus operator=$expr.operator.negative
@query.token.2 expr.token turn=$turn index=2 kind=literal start=7 end=8 text="7" gap=" " literal="7"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=2 end=4 literal="18"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.2 start=7 end=8 literal="7"
@query.node.2 expr.node turn=$turn kind=infix token=$query.token.1 start=2 end=8 operator=$expr.operator.minus left=$query.node.0 right=$query.node.1
```
