---
id: "syntax_to_plan/followup-reference/about-carries-just-the-property"
stage: "syntax_to_plan"
family: "followup-reference"
origin: "eval/stages/focus-cases.mjs#syntax_to_plan/followup-reference/about-carries-just-the-property"
inputOrder: ["previous","input","source","what","relation","country"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@previous session.focus kind=property relation=currency entity="Portugal" attribute="currency" turn=4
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
@goal plan.goal source=$source label="Sweden" relation=currency context=$previous property_source=$previous
```
