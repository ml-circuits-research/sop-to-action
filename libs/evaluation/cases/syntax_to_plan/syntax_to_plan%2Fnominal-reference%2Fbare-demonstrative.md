---
id: "syntax_to_plan/nominal-reference/bare-demonstrative"
stage: "syntax_to_plan"
family: "nominal-reference"
origin: "eval/stages/nominal-reference-cases.mjs#syntax_to_plan/nominal-reference/bare-demonstrative"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Compare Portugal and those."
@clause syntax.clause form=imperative verb="Compare" complement=$operands
@left syntax.nominal head="Portugal"
@right syntax.nominal head="those"
@operands syntax.coordination conjunction="and" conjunct=$left conjunct=$right
```

## Result

### Variant 1

```sop
# empty
```
