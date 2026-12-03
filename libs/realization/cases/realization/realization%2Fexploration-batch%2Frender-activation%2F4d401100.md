---
id: "realization/exploration-batch/render-activation/4d401100"
stage: "realization"
family: "render-activation"
origin: "eval/stages/computation-cases.mjs#realization/arithmetic-template-rendering/status-uses-no-value-field; intervention removes cnl.render with its dependent input closure"
status: "contract"
inputOrder: ["a","b","operation","answer","chosen"]
resultPolicy: "exploration"
expectation: "negative"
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
```

## Checks

### Forbidden

```sop
@unlicensed chat.reply
```
