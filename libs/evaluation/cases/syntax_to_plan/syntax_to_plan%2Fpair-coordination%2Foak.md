---
id: "syntax_to_plan/pair-coordination/oak"
stage: "syntax_to_plan"
family: "pair-coordination"
origin: "eval/stages/cases.mjs#syntax_to_plan/pair-coordination/oak"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=imperative verb="Compare" complement=$group
@left syntax.nominal head="Oak"
@right syntax.nominal head="Okafor" dependent="Iris"
@group syntax.coordination conjunct=$left conjunct=$right conjunction="and"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause label="Oak" relation=description right_label="Iris Okafor"
```
