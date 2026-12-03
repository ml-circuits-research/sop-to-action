---
id: "result_to_reply/delivered-factual-focus/export-actual-found-description"
stage: "result_to_reply"
family: "delivered-factual-focus"
origin: "eval/stages/focus-cases.mjs#result_to_reply/delivered-factual-focus/export-actual-found-description"
inputOrder: ["clock","s","g","m","step","f","r"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@clock turn.context number=5
```

## Request

```sop
@s syntax.clause form=imperative verb="describe"
@g plan.goal source=$s relation=description label="Sweden"
@m plan.method operation=lookup limit=2
@step plan.step goal=$g method=$m relation=description operation=lookup label="Sweden" limit=2
@f kb.record label="Sweden" relation=description value="A country." source=fixture source_id="ref"
@r tool.result step=$step relation=description label="Sweden" status=found value="A country." evidence=$f
```

## Result

### Variant 1

```sop
@render cnl.render input=$r input=$template.value
@focus session.focus turn=5 entity="Sweden" kind=description relation=description result_id="r"
```
