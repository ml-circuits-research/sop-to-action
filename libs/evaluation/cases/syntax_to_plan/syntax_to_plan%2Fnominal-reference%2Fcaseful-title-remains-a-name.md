---
id: "syntax_to_plan/nominal-reference/caseful-title-remains-a-name"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/caseful-title-remains-a-name"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Compare That Little Island and Portugal."
@clause syntax.clause form=imperative verb="Compare" complement=$operands
@left syntax.nominal head="Little Island" dependent="That"
@right syntax.nominal head="Portugal"
@operands syntax.coordination conjunction="and" conjunct=$left conjunct=$right
```

## Result

### Variant 1

```sop
@goal plan.goal source=$clause relation=description label="That Little Island" right_label="Portugal"
```
