---
id: "syntax_to_plan/description-boundaries/comparison-keeps-the-pair-plan"
stage: "syntax_to_plan"
family: "description-boundaries"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-boundaries/comparison-keeps-the-pair-plan"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Compare Python and Ruby."
@request syntax.clause form=imperative verb="Compare" complement=$pair
@left syntax.nominal head="Python"
@right syntax.nominal head="Ruby"
@pair syntax.coordination conjunction="and" conjunct=$left conjunct=$right
```

## Result

### Variant 1

```sop
@goal plan.goal source=$request relation=description label="Python" right_label="Ruby"
```
