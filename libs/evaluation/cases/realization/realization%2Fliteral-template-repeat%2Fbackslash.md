---
id: "realization/literal-template-repeat/backslash"
stage: "realization"
family: "literal-template-repeat"
origin: "synthetic:declared template structure and exact literal interpolation"
status: "quiescent"
variants: [{"name":"Exact rendered text","mode":"exact"}]
---

## Context

```sop
@template cnl.template status=unsupported pattern="{text} / {text}"
```

## Request

```sop
@turn turn.input text="C:\\atlas"
@render cnl.render input=$turn input=$template
```

## Result

### Variant 1

```sop
@reply chat.reply result=unsupported source=$turn template=$template text="C:\\atlas / C:\\atlas"
```
