---
id: "tool_execution/arithmetic-native-division/zero-divisor"
stage: "tool_execution"
family: "arithmetic-native-division"
origin: "eval/stages/computation-cases.mjs#tool_execution/arithmetic-native-division/zero-divisor"
variants: [{"name":"Expected output","mode":"pattern","absent":{"root":["value","numerator","denominator"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@divide tool.arithmetic op=divide output=$root input=$lhs input=$rhs root=true
@read.l tool.arithmetic op=literal output=$lhs literal="12"
@read.r tool.arithmetic op=literal output=$rhs literal="0"
@root tool.arithmetic_value status=pending root=true
@lhs tool.arithmetic_value status=pending
@rhs tool.arithmetic_value status=pending
```

## Result

### Variant 1

```sop
@lhs tool.arithmetic_value source=$read.l status=found value="12" numerator=12 denominator=1
@rhs tool.arithmetic_value source=$read.r status=found value="0" numerator=0 denominator=1
@root tool.arithmetic_value source=$divide status=division_by_zero root=true
```
