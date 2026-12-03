---
id: "tool_execution/sequence-native-projection/irregular-samples-do-not-project"
stage: "tool_execution"
family: "sequence-native-projection"
origin: "eval/stages/computation-cases.mjs#tool_execution/sequence-native-projection/irregular-samples-do-not-project"
variants: [{"name":"Expected output","mode":"pattern","absent":{"result":["value","formula"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Find"
@turn.input turn.input text="Find the 7th value of the sequence [3, 5, 12, 17]."
@goal plan.sequence_goal source=$q operation=project anchor="sequence" position=7 start=1 explicit_start=false
@plan plan.sequence goal=$goal source=$q operation=project anchor="sequence" position=7 start=1 explicit_start=false
@call tool.sequence input=$plan input=$turn.input
```

## Result

### Variant 1

```sop
@result tool.sequence_result invocation=$call status=sequence_no_model start="1" position="7" index="7" differences="2, 7, 5"
```
