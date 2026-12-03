---
id: "expression_analysis/neutral-parser-rejections/unicode-digits-are-not-decimal-grammar"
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
@turn turn.input text="Compute ٣ + 4."
@q syntax.clause form=imperative verb="Compute"
```

## Result

### Variant 1

```sop
@query.result expr.parse_result turn=$turn grammar=$expression.english status=invalid reason=token
```
