---
id: "expression_analysis/expression-admission-controls/fragment-with-two-complements"
stage: "expression_analysis"
family: "expression-admission-controls"
origin: "independent contract fixture: expression-admission-controls"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="3 + 4"
@q syntax.clause form=fragment complement=$subject complement=$second
@subject syntax.nominal head="expression"
@second syntax.nominal head="other"
```

## Result

### Variant 1

```sop
# empty
```
