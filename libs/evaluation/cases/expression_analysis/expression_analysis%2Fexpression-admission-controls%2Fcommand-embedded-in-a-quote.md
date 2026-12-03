---
id: "expression_analysis/expression-admission-controls/command-embedded-in-a-quote"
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
@turn turn.input text="\"Compute 3 + 4.\""
@q syntax.clause form=imperative verb="Compute"
```

## Result

### Variant 1

```sop
# empty
```
