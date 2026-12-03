---
id: "syntax_to_plan/bounded-description/additional-artifact-adjective"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/additional-artifact-adjective"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a short two-sentence description of Saturn."
@request syntax.clause form=imperative verb="Write" complement=$description
@description syntax.nominal dependent="a" dependent="short" dependent="two" dependent="sentence" head="description"
@target syntax.relation marker="of" from=$description to=$subject
@subject syntax.nominal head="Saturn"
```

## Result

### Variant 1

```sop
# empty
```
