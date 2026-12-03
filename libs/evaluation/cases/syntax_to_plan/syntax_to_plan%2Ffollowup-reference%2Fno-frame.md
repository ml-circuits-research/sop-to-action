---
id: "syntax_to_plan/followup-reference/no-frame"
stage: "syntax_to_plan"
family: "followup-reference"
origin: "eval/stages/focus-cases.mjs#syntax_to_plan/followup-reference/no-frame"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@input turn.input text="And Sweden?"
@source syntax.clause form=fragment discourse="And" complement=$country
@country syntax.nominal head="Sweden"
```

## Result

### Variant 1

```sop
# empty
```
