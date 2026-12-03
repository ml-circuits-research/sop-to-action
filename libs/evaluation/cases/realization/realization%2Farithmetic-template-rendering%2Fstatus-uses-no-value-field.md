---
id: "realization/arithmetic-template-rendering/status-uses-no-value-field"
stage: "realization"
family: "arithmetic-template-rendering"
origin: "eval/stages/computation-cases.mjs#realization/arithmetic-template-rendering/status-uses-no-value-field"
inputOrder: ["a","b","operation","answer","chosen","render"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@chosen cnl.template status=division_by_zero pattern="The operation divides by zero."
```

## Request

```sop
@a tool.arithmetic_value status=pending
@b tool.arithmetic_value status=pending
@operation tool.arithmetic op=divide output=$answer input=$a input=$b root=true
@answer tool.arithmetic_value source=$operation status=division_by_zero root=true
@render cnl.render input=$answer input=$chosen
```

## Result

### Variant 1

```sop
@reply chat.reply source=$answer template=$chosen result=division_by_zero text="The operation divides by zero."
```
