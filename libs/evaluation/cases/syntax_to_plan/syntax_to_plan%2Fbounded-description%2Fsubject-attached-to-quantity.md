---
id: "syntax_to_plan/bounded-description/subject-attached-to-quantity"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/subject-attached-to-quantity"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a description in two sentences of Saturn."
@request syntax.clause form=imperative verb="Write" complement=$description
@description syntax.nominal dependent="a" head="description"
@target syntax.relation marker="of" from=$quantity to=$subject
@subject syntax.nominal head="Saturn"
@count syntax.relation marker="in" from=$request to=$quantity attachment=ambiguous
@quantity syntax.nominal dependent="two" head="sentences"
```

## Result

### Variant 1

```sop
# empty
```
