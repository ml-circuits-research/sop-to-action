---
id: "syntax_to_plan/followup-reference/two-owners"
stage: "syntax_to_plan"
family: "followup-reference"
origin: "eval/stages/focus-cases.mjs#syntax_to_plan/followup-reference/two-owners"
inputOrder: ["previous","other","input","source","what","relation","country"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@previous session.focus kind=property relation=currency entity="Portugal" attribute="currency" turn=4
@other session.focus kind=property relation=currency entity="Portugal" attribute="currency" turn=4
```

## Request

```sop
@input turn.input text="What about Sweden?"
@source syntax.clause form=fragment complement=$what
@what syntax.nominal head="What"
@relation syntax.relation from=$source to=$country marker="about"
@country syntax.nominal head="Sweden"
```

## Result

### Variant 1

```sop
# empty
```
