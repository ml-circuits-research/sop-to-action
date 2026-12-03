---
id: "realization/literal-template-adjacent-repeat/empty"
stage: "realization"
family: "literal-template-adjacent-repeat"
origin: "synthetic:declared template structure and exact literal interpolation"
status: "contract"
variants: [{"name":"Exact rendered text","mode":"exact"}]
---

## Context

```sop
@template cnl.template status=unsupported pattern="{text}{text}"
```

## Request

```sop
@turn turn.input text=""
@render cnl.render input=$turn input=$template
```

## Result

### Variant 1

```sop
@reply chat.reply result=unsupported source=$turn template=$template text=""
```
