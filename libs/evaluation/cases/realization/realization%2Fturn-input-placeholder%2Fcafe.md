---
id: "realization/turn-input-placeholder/cafe"
stage: "realization"
family: "turn-input-placeholder"
origin: "eval/stages/cases.mjs#realization/turn-input-placeholder/cafe"
inputOrder: ["turn","template.turn","request.render"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.turn cnl.template status=unsupported pattern="Received: {text}"
```

## Request

```sop
@turn turn.input text="What is Café Meridian?"
@request.render cnl.render input=$turn input=$template.turn
```

## Result

### Variant 1

```sop
@expected chat.reply text="Received: What is Café Meridian?" result=unsupported source=$turn template=$template.turn
```
