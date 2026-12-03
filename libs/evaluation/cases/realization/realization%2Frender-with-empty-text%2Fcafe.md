---
id: "realization/render-with-empty-text/cafe"
stage: "realization"
family: "render-with-empty-text"
origin: "eval/stages/cases.mjs#realization/render-with-empty-text/cafe"
status: "contract"
inputOrder: ["turn","template.empty","request.render"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.empty cnl.template status=unsupported pattern=""
```

## Request

```sop
@turn turn.input text="What is Café Meridian?"
@request.render cnl.render input=$turn input=$template.empty
```

## Result

### Variant 1

```sop
@expected chat.reply text="" result=unsupported source=$turn template=$template.empty
```
