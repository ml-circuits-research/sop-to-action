---
id: "expression_analysis/expression-declared-grammar/missing-grammar"
stage: "expression_analysis"
family: "expression-declared-grammar"
origin: "independent contract fixture: expression-declared-grammar"
withoutDefaults: ["expression.english"]
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Compute 3 + 4."
@q syntax.clause form=imperative verb="Compute"
```

## Result

### Variant 1

```sop
# empty
```
