---
id: "syntax_to_plan/bounded-description/unresolved-demonstrative"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/unresolved-demonstrative"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a two-sentence description of this planet."
@request syntax.clause form=imperative verb="Write" complement=$description
@description syntax.nominal dependent="a" dependent="two" dependent="sentence" head="description"
@target syntax.relation marker="of" from=$description to=$subject
@subject syntax.nominal dependent="this" head="planet"
```

## Result

### Variant 1

```sop
# empty
```
