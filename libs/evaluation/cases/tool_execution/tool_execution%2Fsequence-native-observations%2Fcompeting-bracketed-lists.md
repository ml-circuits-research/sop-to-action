---
id: "tool_execution/sequence-native-observations/competing-bracketed-lists"
stage: "tool_execution"
family: "sequence-native-observations"
origin: "eval/stages/computation-cases.mjs#tool_execution/sequence-native-observations/competing-bracketed-lists"
variants: [{"name":"Expected output","mode":"pattern","absent":{"result":["span_start","span_end","value"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Find"
@turn.input turn.input text="Find the 3rd value of the sequence [3, 5, 12] [8, 10]."
@goal plan.sequence_goal source=$q operation=project anchor="sequence" position=3 start=1 explicit_start=false
@plan plan.sequence goal=$goal source=$q operation=project anchor="sequence" position=3 start=1 explicit_start=false
@call tool.sequence input=$plan input=$turn.input
```

## Result

### Variant 1

```sop
@result tool.sequence_result invocation=$call status=sequence_missing_data
```
