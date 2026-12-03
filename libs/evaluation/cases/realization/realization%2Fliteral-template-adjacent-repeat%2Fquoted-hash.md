---
id: "realization/literal-template-adjacent-repeat/quoted-hash"
stage: "realization"
family: "literal-template-adjacent-repeat"
origin: "synthetic:declared template structure and exact literal interpolation"
status: "quiescent"
variants: [{"name":"Exact rendered text","mode":"exact"}]
---

## Context

```sop
@template cnl.template status=unsupported pattern="{text}{text}"
```

## Request

```sop
@turn turn.input text="\"notes\" #17"
@render cnl.render input=$turn input=$template
```

## Result

### Variant 1

```sop
@reply chat.reply result=unsupported source=$turn template=$template text="\"notes\" #17\"notes\" #17"
```
