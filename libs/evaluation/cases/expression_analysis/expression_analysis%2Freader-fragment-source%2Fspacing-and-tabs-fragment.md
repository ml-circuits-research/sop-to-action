---
id: "expression_analysis/reader-fragment-source/spacing-and-tabs-fragment"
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
@turn turn.input text="  8\t+\t 4  "
@q syntax.clause form=fragment complement=$subject
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.2 token=$query.token.0 token=$query.token.1 token=$query.token.2 node=$query.node.0 node=$query.node.1 node=$query.node.2
@query.token.0 expr.token turn=$turn index=0 kind=literal start=2 end=3 text="8" gap="" literal="8"
@query.token.1 expr.token turn=$turn index=1 kind=operator start=4 end=5 text="+" gap="\t" lexeme=$expr.lexeme.plus operator=$expr.operator.plus operator=$expr.operator.positive
@query.token.2 expr.token turn=$turn index=2 kind=literal start=7 end=8 text="4" gap="\t " literal="4"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=2 end=3 literal="8"
@query.node.1 expr.node turn=$turn kind=literal token=$query.token.2 start=7 end=8 literal="4"
@query.node.2 expr.node turn=$turn kind=infix token=$query.token.1 start=2 end=8 operator=$expr.operator.plus left=$query.node.0 right=$query.node.1
```
