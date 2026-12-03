---
id: "syntax_to_plan/pair-with-marker/harbor"
stage: "syntax_to_plan"
family: "pair-with-marker"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-with-marker/harbor"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="cOmPaRe" complement=$left
@left syntax.nominal head="Harbor" dependent="North"
@right syntax.nominal head="Reed" dependent="Amelia"
@marker syntax.relation from=$clause to=$right attachment=ambiguous marker="wItH"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause label="North Harbor" relation=description right_label="Amelia Reed"
```
