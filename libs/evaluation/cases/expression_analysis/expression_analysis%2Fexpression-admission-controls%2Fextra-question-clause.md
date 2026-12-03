---
id: "expression_analysis/expression-admission-controls/extra-question-clause"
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
@turn turn.input text="What is 3 + 4? Leave it."
@q syntax.clause form=interrogative verb="is" subject=$what complement=$subject
@what syntax.nominal head="What"
@subject syntax.nominal head="expression"
```

## Result

### Variant 1

```sop
# empty
```
