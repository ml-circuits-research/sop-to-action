---
id: "expression_analysis/arithmetic-question-source/single-small-decimal-question"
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
@turn turn.input text="What is .125?"
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=parsed root=$query.node.0 token=$query.token.0 node=$query.node.0
@query.token.0 expr.token turn=$turn index=0 kind=literal start=8 end=12 text=".125" gap="" literal=".125"
@query.node.0 expr.node turn=$turn kind=literal token=$query.token.0 start=8 end=12 literal=".125"
```
