---
id: "syntax_to_plan/description-boundaries/additional-action"
stage: "syntax_to_plan"
family: "description-boundaries"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/description-boundaries/additional-action"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Describe Mars and draft a checklist."
@request syntax.clause form=imperative verb="Describe" complement=$subject
@subject syntax.nominal head="Mars"
@extra syntax.clause form=imperative verb="draft" complement=$object
@object syntax.nominal head="checklist" dependent="a"
@both syntax.coordination conjunction="and" conjunct=$request conjunct=$extra
```

## Result

### Variant 1

```sop
# empty
```
