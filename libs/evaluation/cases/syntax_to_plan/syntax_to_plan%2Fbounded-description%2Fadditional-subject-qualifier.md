---
id: "syntax_to_plan/bounded-description/additional-subject-qualifier"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/additional-subject-qualifier"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a two-sentence description of Saturn with its rings."
@request syntax.clause form=imperative verb="Write" complement=$description
@description syntax.nominal dependent="a" dependent="two" dependent="sentence" head="description"
@target syntax.relation marker="of" from=$description to=$subject
@subject syntax.nominal head="Saturn"
@qualifier.link syntax.relation marker="with" from=$subject to=$qualifier
@qualifier syntax.nominal dependent="its" head="rings"
```

## Result

### Variant 1

```sop
# empty
```
