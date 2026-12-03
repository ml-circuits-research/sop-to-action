---
id: "syntax_to_plan/bounded-description/additional-language-relation"
stage: "syntax_to_plan"
family: "bounded-description"
origin: "eval/stages/bounded-description-cases.mjs#syntax_to_plan/bounded-description/additional-language-relation"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Write a two-sentence description of Saturn in French."
@request syntax.clause form=imperative verb="Write" complement=$description
@description syntax.nominal dependent="a" dependent="two" dependent="sentence" head="description"
@target syntax.relation marker="of" from=$description to=$subject
@subject syntax.nominal head="Saturn"
@language.link syntax.relation marker="in" from=$description to=$language
@language syntax.nominal head="French"
```

## Result

### Variant 1

```sop
# empty
```
