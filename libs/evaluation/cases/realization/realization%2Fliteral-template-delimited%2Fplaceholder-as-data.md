---
id: "realization/literal-template-delimited/placeholder-as-data"
stage: "realization"
family: "literal-template-delimited"
origin: "synthetic:declared template structure and exact literal interpolation"
status: "quiescent"
variants: [{"name":"Exact rendered text","mode":"exact"}]
---

## Context

```sop
@template cnl.template status=unsupported pattern="[{text}]"
```

## Request

```sop
@turn turn.input text="{text}"
@render cnl.render input=$turn input=$template
```

## Result

### Variant 1

```sop
@reply chat.reply result=unsupported source=$turn template=$template text="[{text}]"
```
