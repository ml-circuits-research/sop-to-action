---
id: "syntax_to_plan/description-frames/direct-nominal-geology"
stage: "syntax_to_plan"
family: "description-frames"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-frames/direct-nominal-geology"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Describe plate tectonics."
@request syntax.clause form=imperative verb="Describe" complement=$subject
@subject syntax.nominal head="tectonics" dependent="plate"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$request relation=description label="plate tectonics"
```
