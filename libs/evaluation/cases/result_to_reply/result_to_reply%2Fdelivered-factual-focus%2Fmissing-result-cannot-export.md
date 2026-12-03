---
id: "result_to_reply/delivered-factual-focus/missing-result-cannot-export"
stage: "result_to_reply"
family: "delivered-factual-focus"
origin: "eval/stages/focus-cases.mjs#result_to_reply/delivered-factual-focus/missing-result-cannot-export"
inputOrder: ["clock","s","g","m","step","r"]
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
@r tool.result step=$step relation=description label="Sweden" status=missing
```

## Result

### Variant 1

```sop
@render cnl.render input=$r input=$template.missing
```
