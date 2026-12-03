---
id: "syntax_to_plan/bounded-description/nonexact-bound"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/nonexact-bound"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a description of Saturn in up to two sentences."
@request syntax.clause form=imperative verb="Write" complement=$description
@description syntax.nominal dependent="a" head="description"
@target syntax.relation marker="of" from=$description to=$subject
@subject syntax.nominal head="Saturn"
@count syntax.relation marker="in" from=$request to=$quantity attachment=ambiguous
@quantity syntax.nominal dependent="up" dependent="to" dependent="two" head="sentences"
```

## Result

### Variant 1

```sop
# empty
```
