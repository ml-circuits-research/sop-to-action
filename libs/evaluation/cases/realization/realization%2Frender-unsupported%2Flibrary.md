---
id: "realization/render-unsupported/library"
stage: "realization"
family: "render-unsupported"
origin: "eval/stages/cases.mjs#realization/render-unsupported/library"
inputOrder: ["turn","template.unsupported","request.render"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.unsupported cnl.template status=unsupported pattern="I could not form a supported plan for this request."
```

## Request

```sop
@turn turn.input text="What is Maple Street Public Library?"
@request.render cnl.render input=$turn input=$template.unsupported
```

## Result

### Variant 1

```sop
@expected chat.reply text="I could not form a supported plan for this request." result=unsupported source=$turn template=$template.unsupported
```
