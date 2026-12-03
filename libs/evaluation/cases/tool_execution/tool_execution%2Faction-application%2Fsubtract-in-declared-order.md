---
id: "tool_execution/action-application/subtract-in-declared-order"
stage: "tool_execution"
family: "action-application"
origin: "eval/stages/action-application-cases.mjs#tool_execution/action-application/subtract-in-declared-order"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@value.1 tool.arithmetic_value status=pending
@value.2 tool.arithmetic_value status=pending
@value.root tool.arithmetic_value status=pending root=true
@call.1 tool.arithmetic op=literal literal="24" output=$value.1
@call.2 tool.arithmetic op=literal literal="6" output=$value.2
@call.root tool.arithmetic op=subtract input=$value.1 input=$value.2 output=$value.root root=true
```

## Result

### Variant 1

```sop
@first tool.arithmetic_value status=found value="24"
@second tool.arithmetic_value status=found value="6"
@result tool.arithmetic_value status=found value="18" root=true
```
