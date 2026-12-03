---
id: "syntax_to_plan/nominal-reference/exact-acronym-remains-a-name"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/exact-acronym-remains-a-name"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Compare US with Portugal."
@clause syntax.clause form=imperative verb="Compare" complement=$left
@left syntax.nominal head="US"
@right syntax.nominal head="Portugal"
@with syntax.relation from=$left to=$right marker="with"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause relation=description label="US" right_label="Portugal"
```
