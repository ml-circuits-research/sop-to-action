---
id: "syntax_to_plan/pair-coordination/harbor"
stage: "syntax_to_plan"
family: "pair-coordination"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-coordination/harbor"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$group
@left syntax.nominal head="Harbor" dependent="North"
@right syntax.nominal head="Reed" dependent="Amelia"
@group syntax.coordination conjunct=$left conjunct=$right conjunction="and"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause label="North Harbor" relation=description right_label="Amelia Reed"
```
