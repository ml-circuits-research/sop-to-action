---
id: "result_to_reply/arithmetic-template-selection/division-by-zero-without-value"
stage: "result_to_reply"
family: "arithmetic-template-selection"
origin: "eval/stages/computation-cases.mjs#result_to_reply/arithmetic-template-selection/division-by-zero-without-value"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="What is 1 / 0?"
@a tool.arithmetic_value status=pending
@b tool.arithmetic_value status=pending
@operation tool.arithmetic op=divide output=$answer input=$a input=$b root=true
@answer tool.arithmetic_value source=$operation status=division_by_zero root=true
```

## Result

### Variant 1

```sop
@render cnl.render input=$answer input=$arithmetic.zero
```
