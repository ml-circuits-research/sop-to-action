---
id: "expression_analysis/arithmetic-question-source/leading-zeros-question"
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
@turn turn.input text="What is 0007.050?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.0 token=$query.token.0 node=$query.node.0
@query.token.0 expr.token turn=$turn index=0 kind=literal start=8 end=16 text="0007.050" gap="" literal="0007.050"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=8 end=16 literal="0007.050"
```
