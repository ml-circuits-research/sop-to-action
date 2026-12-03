---
id: "syntax_to_plan/description-boundaries/additional-output-modifier"
stage: "syntax_to_plan"
family: "description-boundaries"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-boundaries/additional-output-modifier"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Describe zinc briefly."
@request syntax.clause form=imperative verb="Describe" complement=$subject modifier="briefly"
@subject syntax.nominal head="zinc"
```

## Result

### Variant 1

```sop
# empty
```
