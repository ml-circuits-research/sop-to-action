---
id: "syntax_to_plan/description-boundaries/procedural-explanation"
stage: "syntax_to_plan"
family: "description-boundaries"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-boundaries/procedural-explanation"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Explain how to replace the filter."
@request syntax.clause form=imperative verb="Explain"
@embedded syntax.clause form=nonfinite verb="replace" modifier="how"
@link syntax.relation from=$request to=$embedded
```

## Result

### Variant 1

```sop
# empty
```
