---
id: "syntax_to_plan/bounded-description/subject-cannot-be-the-measure-nominal"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/subject-cannot-be-the-measure-nominal"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a description of two sentences in two sentences."
@request syntax.clause form=imperative verb="Write" complement=$description
@description syntax.nominal dependent="a" head="description"
@target syntax.relation marker="of" from=$description to=$subject
@subject syntax.nominal dependent="two" head="sentences"
@count syntax.relation marker="in" from=$request to=$subject
```

## Result

### Variant 1

```sop
# empty
```
