---
id: "expression_analysis/neutral-parser-rejections/identifier-does-not-denote-a-number"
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
@turn turn.input text="Compute amount plus 3."
@q syntax.clause form=imperative verb="Compute"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=invalid reason=token
```
