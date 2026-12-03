---
id: "syntax_to_plan/nominal-reference/incidental-demonstrative-not-in-determiner-position"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/incidental-demonstrative-not-in-determiner-position"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Compare The that Clause and The This Collection."
@clause syntax.clause form=imperative verb="Compare" complement=$operands
@left syntax.nominal head="Clause" dependent="The" dependent="that"
@right syntax.nominal head="Collection" dependent="The" dependent="This"
@operands syntax.coordination conjunction="and" conjunct=$left conjunct=$right
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause relation=description label="The that Clause" right_label="The This Collection"
```
