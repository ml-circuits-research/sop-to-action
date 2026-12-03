---
id: "syntax_to_plan/pair-with-marker/museum"
stage: "syntax_to_plan"
family: "pair-with-marker"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-with-marker/museum"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="cOmPaRe" complement=$left
@left syntax.nominal head="Museum" dependent="River" dependent="History"
@right syntax.nominal head="Price" dependent="Theo"
@marker syntax.relation from=$clause to=$right attachment=ambiguous marker="wItH"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause label="River History Museum" relation=description right_label="Theo Price"
```
