---
id: "syntax_to_plan/pair-coordination/cafe"
stage: "syntax_to_plan"
family: "pair-coordination"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-coordination/cafe"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$group
@left syntax.nominal head="Meridian" dependent="Café"
@right syntax.nominal head="Rivera" dependent="Ada"
@group syntax.coordination conjunct=$left conjunct=$right conjunction="and"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause label="Café Meridian" relation=description right_label="Ada Rivera"
```
