---
id: "realization/literal-template-multiline/newline"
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
@turn turn.input text="one\r\ntwo"
@render cnl.render input=$turn input=$template
```

## Result

### Variant 1

```sop
@reply chat.reply result=unsupported source=$turn template=$template text="A\none\r\ntwo\nZ"
```
