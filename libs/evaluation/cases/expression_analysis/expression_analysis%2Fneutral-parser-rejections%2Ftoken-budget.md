---
id: "expression_analysis/neutral-parser-rejections/token-budget"
stage: "expression_analysis"
family: "neutral-parser-rejections"
origin: "independent contract fixture: neutral-parser-rejections"
variants: [{"name":"Expected output","mode":"pattern","absent":{"query.result":["root","node","token"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Compute 1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1."
@q syntax.clause form=imperative verb="Compute"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=limit reason=budget
```
