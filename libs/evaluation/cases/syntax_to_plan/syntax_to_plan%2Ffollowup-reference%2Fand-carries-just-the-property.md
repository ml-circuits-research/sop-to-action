---
id: "syntax_to_plan/followup-reference/and-carries-just-the-property"
stage: "syntax_to_plan"
family: "followup-reference"
origin: "eval/stages/focus-cases.mjs#syntax_to_plan/followup-reference/and-carries-just-the-property"
inputOrder: ["previous","input","source","country"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@previous session.focus kind=property relation=currency entity="Portugal" attribute="currency" turn=4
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
@goal plan.goal source=$source label="Sweden" relation=currency context=$previous property_source=$previous
```
