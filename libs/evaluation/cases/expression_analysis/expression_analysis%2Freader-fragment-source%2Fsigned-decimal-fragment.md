---
id: "expression_analysis/reader-fragment-source/signed-decimal-fragment"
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
@turn turn.input text="  +.25  "
@q syntax.clause form=fragment complement=$subject
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.1 token=$query.token.0 token=$query.token.1 node=$query.node.0 node=$query.node.1
@query.token.0 expr.token turn=$turn index=0 kind=operator start=2 end=3 text="+" gap="" lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive
@query.token.1 expr.token turn=$turn index=1 kind=literal start=3 end=6 text=".25" gap="" literal=".25"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.1 start=3 end=6 literal=".25"
@query.node.1 expr.node turn=$turn kind=prefix token=$query.token.0 start=2 end=6 operator=$expr.operator.positive child=$query.node.0
```
