---
id: "syntax_to_plan/bounded-description/unbounded-description-uses-ordinary-lookup"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/unbounded-description-uses-ordinary-lookup"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a description of Saturn."
@request syntax.clause form=imperative verb="Write" complement=$description
@description syntax.nominal dependent="a" head="description"
@target syntax.relation marker="of" from=$description to=$subject
@subject syntax.nominal head="Saturn"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$request relation=description label="Saturn"
```
