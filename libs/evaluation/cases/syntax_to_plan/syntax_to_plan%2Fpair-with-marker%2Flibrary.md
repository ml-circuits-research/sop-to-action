---
id: "syntax_to_plan/pair-with-marker/library"
stage: "syntax_to_plan"
family: "pair-with-marker"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-with-marker/library"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="cOmPaRe" complement=$left
@left syntax.nominal head="Library" dependent="Maple" dependent="Street" dependent="Public"
@right syntax.nominal head="Vale" dependent="Nora"
@marker syntax.relation from=$clause to=$right attachment=ambiguous marker="wItH"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause label="Maple Street Public Library" relation=description right_label="Nora Vale"
```
