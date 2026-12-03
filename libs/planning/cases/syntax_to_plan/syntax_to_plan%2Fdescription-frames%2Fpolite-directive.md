---
id: "syntax_to_plan/description-frames/polite-directive"
stage: "syntax_to_plan"
family: "description-frames"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-frames/polite-directive"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Please describe rain shadows."
@request syntax.clause form=imperative verb="describe" complement=$subject discourse="Please"
@subject syntax.nominal head="shadows" dependent="rain"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$request relation=description label="rain shadows"
```
