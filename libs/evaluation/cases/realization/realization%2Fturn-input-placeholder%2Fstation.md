---
id: "realization/turn-input-placeholder/station"
stage: "realization"
family: "turn-input-placeholder"
origin: "eval/stages/cases.mjs#realization/turn-input-placeholder/station"
inputOrder: ["turn","template.turn","request.render"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@template.turn cnl.template status=unsupported pattern="Received: {text}"
```

## Request

```sop
@turn turn.input text="What is Alder Research Station?"
@request.render cnl.render input=$turn input=$template.turn
```

## Result

### Variant 1

```sop
@expected chat.reply text="Received: What is Alder Research Station?" result=unsupported source=$turn template=$template.turn
```
