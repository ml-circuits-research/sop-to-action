---
id: "realization/literal-template-multiline/right-to-left"
stage: "realization"
family: "literal-template-multiline"
origin: "synthetic:declared template structure and exact literal interpolation"
status: "quiescent"
variants: [{"name":"Exact rendered text","mode":"exact"}]
---

## Context

```sop
@template cnl.template status=unsupported pattern="A\n{text}\nZ"
```

## Request

```sop
@turn turn.input text="תחנה 7"
@render cnl.render input=$turn input=$template
```

## Result

### Variant 1

```sop
@reply chat.reply result=unsupported source=$turn template=$template text="A\nתחנה 7\nZ"
```
